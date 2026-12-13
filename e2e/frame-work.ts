import type { Browser, CDPSession, Page } from "@playwright/test";

/**
 * What a frame blocks for, counted from the work the page did on its main thread rather than from
 * the clock (issue 481, design language 1.6 rule 10). A loaded runner takes the CPU away from the
 * page partway through a frame: Long Animation Frames then report the frame as long by the clock,
 * though the page did little. A Chrome trace tells each main-thread task's CPU time, which the
 * runner's load leaves alone, while a page that really works long still shows it. Chromium only.
 */

/** A frame as Long Animation Frames report it, on the page's clock, in ms. */
export interface Frame {
  start: number;
  end: number;
  /** When its rendering began, or 0 if it rendered nothing. */
  renderStart: number;
  /** Its `blockingDuration`: clock time, which counts the runner's load. */
  clockBlocking: number;
}

/** A task the page's main thread ran, on the trace's clock, in ms. */
interface Task {
  pid: number;
  start: number;
  end: number;
  /** The main thread's CPU time in the task. */
  cpu: number;
}

/** The stretch of the trace's clock one recording covers. */
interface Covered {
  from: number;
  to: number;
}

interface Kept {
  cdp: CDPSession;
  tasks: Task[];
  covered: Covered[];
  recording: boolean;
  /** A recording being stopped, which a new one waits for: a browser records one at a time. */
  stopping?: Promise<unknown>;
}

const kept = new WeakMap<Browser, Kept>();

/** The trace's category that holds each task with its CPU time, and the one for marks. */
const CATEGORIES = ["toplevel", "blink.user_timing"];

/** A task under 50 ms blocks nothing; past it, each ms blocks (Long Animation Frames). */
const LONG_TASK_MS = 50;

/**
 * Starts keeping the main-thread work of every page in `browser`, forgetting any kept before,
 * unless it keeps it already. Says whether it started.
 */
export async function keepWork(browser: Browser): Promise<boolean> {
  const before = kept.get(browser);
  if (before?.recording) return false;
  await before?.stopping;
  const cdp = before?.cdp ?? (await browser.newBrowserCDPSession());
  kept.set(browser, { cdp, tasks: [], covered: [], recording: true });
  await record(cdp);
  return true;
}

/** Stops keeping work in `browser`, as a test ends. */
export function stopKeepingWork(browser: Browser): Promise<unknown> {
  const state = kept.get(browser);
  if (!state?.recording) return Promise.resolve();
  state.recording = false;
  state.stopping = stop(state.cdp)
    .then((stream) => state.cdp.send("IO.close", { handle: stream }))
    .catch(() => {});
  return state.stopping;
}

/**
 * What each of `frames` blocked for by its main-thread work, as Long Animation Frames count
 * blocking: each task's time past 50 ms, the rendering counted with the frame's longest task. A
 * frame the trace doesn't cover keeps its clock time, so nothing goes uncounted. Needs `keepWork`.
 */
export async function blockingByWork(page: Page, frames: Frame[]): Promise<number[]> {
  const browser = page.context().browser();
  const state = browser && kept.get(browser);
  if (!browser || !state?.recording)
    throw new Error("blockingByWork needs keepWork on the page's browser first");
  // A mark on the page's clock, found in the trace, ties the two clocks together.
  const name = `frame-work-${Math.random().toString(36).slice(2)}`;
  const markedAt = await page.evaluate((name) => performance.mark(name).startTime, name);
  // Recording again before reading what was recorded keeps the stretch nothing covers short,
  // since a check may still look back at frames from now on (`longestBlockFromEntrance`).
  const stream = await stop(state.cdp);
  await record(state.cdp);
  const events = JSON.parse(await read(state.cdp, stream)).traceEvents as Event[];
  keepTasks(state, events);
  const mark = events.find((event) => event.name === name);
  if (!mark) throw new Error("the trace lost the page's mark");
  const offset = mark.ts / 1000 - markedAt;
  const tasks = state.tasks.filter((task) => task.pid === mark.pid);
  return frames.map((frame) => {
    const start = frame.start + offset;
    const end = frame.end + offset;
    if (!state.covered.some((each) => each.from <= start && end <= each.to))
      return frame.clockBlocking;
    // Tasks start and end on the frame's edges; the clocks agree to within their rounding.
    const inFrame = tasks.filter(
      (task) => task.start >= start - 1 && task.end <= end + 1,
    );
    return blocking(inFrame, frame.renderStart ? frame.renderStart + offset : undefined);
  });
}

/** Starts a recording of the trace's categories. */
async function record(cdp: CDPSession) {
  await cdp.send("Tracing.start", {
    traceConfig: { includedCategories: CATEGORIES },
    transferMode: "ReturnAsStream",
  });
}

/** Ends the recording, and returns the stream that holds it. */
async function stop(cdp: CDPSession): Promise<string> {
  const complete = new Promise<string>((done) =>
    cdp.once("Tracing.tracingComplete", (event) => done(event.stream ?? "")),
  );
  await cdp.send("Tracing.end");
  return complete;
}

/** Reads a recording's stream to its end. */
async function read(cdp: CDPSession, handle: string): Promise<string> {
  let text = "";
  for (;;) {
    const chunk = await cdp.send("IO.read", { handle });
    text += chunk.base64Encoded
      ? Buffer.from(chunk.data, "base64").toString()
      : chunk.data;
    if (chunk.eof) break;
  }
  await cdp.send("IO.close", { handle });
  return text;
}

/** One trace event, as Chrome writes it. */
interface Event {
  name: string;
  ph: string;
  pid: number;
  tid: number;
  ts: number;
  dur?: number;
  tdur?: number;
  args?: { name?: string };
}

/** Keeps the renderers' main-thread tasks of one recording, and the stretch it covers. */
function keepTasks(state: Kept, events: Event[]) {
  const mains = new Set(
    events
      .filter(
        (event) => event.name === "thread_name" && event.args?.name === "CrRendererMain",
      )
      .map((event) => `${event.pid}:${event.tid}`),
  );
  const timed = events.filter((event) => event.ts > 0);
  if (timed.length > 0)
    state.covered.push({
      from: Math.min(...timed.map((event) => event.ts)) / 1000,
      to: Math.max(...timed.map((event) => event.ts + (event.dur ?? 0))) / 1000,
    });
  for (const event of events) {
    if (event.ph !== "X" || event.name !== "ThreadControllerImpl::RunTask") continue;
    if (!mains.has(`${event.pid}:${event.tid}`)) continue;
    // A task the trace gives no CPU time counts all its clock time, so nothing goes uncounted.
    state.tasks.push({
      pid: event.pid,
      start: event.ts / 1000,
      end: (event.ts + (event.dur ?? 0)) / 1000,
      cpu: (event.tdur ?? event.dur ?? 0) / 1000,
    });
  }
}

/** A frame's blocking from its tasks' CPU time, its rendering task counted with the longest. */
function blocking(tasks: Task[], renderAt?: number): number {
  const rendering =
    renderAt === undefined
      ? undefined
      : tasks.find((task) => task.start <= renderAt + 1 && renderAt - 1 <= task.end);
  const rest = tasks.filter((task) => task !== rendering).map((task) => task.cpu);
  const longest = rest.indexOf(Math.max(...rest));
  const cpus = rest.map((cpu, i) => (i === longest ? cpu + (rendering?.cpu ?? 0) : cpu));
  if (rendering && rest.length === 0) cpus.push(rendering.cpu);
  return cpus.reduce((sum, cpu) => sum + Math.max(0, cpu - LONG_TASK_MS), 0);
}

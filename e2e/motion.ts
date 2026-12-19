import type { BrowserContext, Page } from "@playwright/test";
import { blockingByWork, type Frame, keepWork, stopKeepingWork } from "./frame-work.ts";

/**
 * Measures motion against the Owner's rule, every transition and movement has to be smooth, without exception
 * (design language §1.6, ticket 187). Chromium reports layout shifts and long animation frames;
 * Safari doesn't, so these run in Chromium only.
 */

/** The properties an animation may change (§1.6, rule 1). */
const ALLOWED = new Set([
  "opacity",
  "transform",
  "translate",
  "scale",
  "rotate",
  "color",
  "background-color",
  "border-color",
  // A transition of border-color runs, and is reported, side by side.
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "fill",
  "stroke",
]);

export interface Motion {
  /** What started it: a CSS transition, a CSS animation, or a script's `animate`. */
  kind: "transition" | "animation" | "script";
  /** The element's aria-label or `data-slot`, for a readable failure. */
  on: string;
  properties: string[];
  durationMs: number;
  /** For a script's animation, the transform its first frame starts from. */
  from?: string;
}

/**
 * Records every animation the page runs from now on: transitions by the property they change,
 * CSS and scripted animations by their keyframes' properties. A blur of 0 that tw-animate writes
 * into every keyframe moves nothing, so it isn't counted. It also keeps the main thread's work
 * from now on, so a long-frame check can count a frame that started before it looked (issue 481).
 */
export async function recordMotion(context: BrowserContext) {
  await keepWorkFor(context);
  await context.addInitScript(`
    window.__moved = [];
    const name = (el) =>
      (el && el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("data-slot"))) || el?.tagName || "";
    const unchangedFilter = (key, frames) =>
      key === "filter" && frames.every((frame) => !frame.filter || /^(none|blur\\(0(px)?\\))$/.test(String(frame.filter)));
    const propertiesOf = (frames) =>
      [...new Set(frames.flatMap((frame) => Object.keys(frame)))]
        .filter((key) => !["offset", "easing", "composite", "computedOffset"].includes(key))
        .filter((key) => !unchangedFilter(key, frames))
        .map((key) => key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()));
    const durationOf = (animation) => {
      const duration = animation.effect.getComputedTiming().duration;
      return typeof duration === "number" ? duration : 0;
    };
    // A transition's own duration: the one listed at its property, or at the shorthand it is a
    // longhand of, or at "all".
    const transitionMs = (el, property) => {
      const style = getComputedStyle(el);
      const properties = style.transitionProperty.split(", ");
      const durations = style.transitionDuration.split(", ");
      const shorthand = property.replace(/^border-(top|right|bottom|left)-color$/, "border-color");
      const at = [property, shorthand, "all"].map((each) => properties.indexOf(each)).find((i) => i >= 0) ?? 0;
      return parseFloat(durations[at % durations.length]) * 1000;
    };
    addEventListener("transitionrun", (event) => {
      window.__moved.push({ kind: "transition", on: name(event.target), properties: [event.propertyName],
        durationMs: transitionMs(event.target, event.propertyName) });
    }, true);
    // A CSS animation's timing and the properties its keyframes change, by its name on \`el\`: read
    // from the animation while it runs, and from the style sheets once it has ended, as WebKit on
    // a busy runner can tell of its start only then (issue 520).
    const ms = (value) => (value.endsWith("ms") ? parseFloat(value) : parseFloat(value) * 1000);
    const withVars = (el, value) =>
      String(value).replace(/var\\((--[\\w-]+),\\s*([^()]*)\\)/g, (_, custom, fallback) =>
        getComputedStyle(el).getPropertyValue(custom).trim() || fallback.trim());
    const keyframesNamed = (rules, wanted) => {
      let found;
      for (const rule of rules) {
        if (rule instanceof CSSKeyframesRule && rule.name === wanted) found = rule;
        else if (rule.cssRules) found = keyframesNamed(rule.cssRules, wanted) ?? found;
      }
      return found;
    };
    const keyframesOf = (el, wanted) => {
      let found;
      for (const sheet of document.styleSheets) {
        try {
          found = keyframesNamed(sheet.cssRules, wanted) ?? found;
        } catch {}
      }
      return [...(found?.cssRules ?? [])].map((frame) =>
        Object.fromEntries([...frame.style].map((key) => [
          key.replace(/-([a-z])/g, (_, c) => c.toUpperCase()),
          withVars(el, frame.style.getPropertyValue(key)),
        ])));
    };
    // One driven by a scroll follows the Owner's finger, not a clock, so it is no motion here: a
    // scroll area's foot fade (ticket 858).
    window.__cssAnimationOf = (el, wanted) => {
      const live = el.getAnimations().find((each) => each.animationName === wanted);
      if (live && live.timeline && !(live.timeline instanceof DocumentTimeline)) return undefined;
      if (live) {
        const timing = live.effect.getComputedTiming();
        return { delay: Number(timing.delay), duration: durationOf(live), endTime: Number(timing.endTime),
          iterations: timing.iterations, properties: propertiesOf(live.effect.getKeyframes()) };
      }
      const style = getComputedStyle(el);
      const at = style.animationName.split(", ").indexOf(wanted);
      if (at < 0) return undefined;
      const pick = (list) => { const all = list.split(", "); return all[at % all.length]; };
      if ((pick(style.animationTimeline ?? "auto") ?? "auto") !== "auto") return undefined;
      const delay = ms(pick(style.animationDelay));
      const duration = ms(pick(style.animationDuration));
      const count = pick(style.animationIterationCount);
      const iterations = count === "infinite" ? Infinity : Number(count);
      // One that lasts no time ran no frame, as Radix's Tabs keeps a tab's first draw still.
      if (duration * iterations === 0) return undefined;
      return { delay, duration, endTime: delay + duration * iterations, iterations,
        properties: propertiesOf(keyframesOf(el, wanted)) };
    };
    // When each animation starts, so a long-frame check counts from the motion it is about.
    window.__starts = [];
    addEventListener("animationstart", (event) => {
      const animation = window.__cssAnimationOf(event.target, event.animationName);
      if (!animation) return;
      window.__starts.push({ on: event.target, at: performance.now(),
        loop: animation.iterations === Infinity });
      window.__moved.push({ kind: "animation", on: name(event.target),
        properties: animation.properties, durationMs: animation.duration });
    }, true);
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      const keyframes = animation.effect.getKeyframes();
      window.__moved.push({ kind: "script", on: name(this), properties: propertiesOf(keyframes),
        durationMs: durationOf(animation), from: keyframes[0]?.transform ?? "" });
      return animation;
    };
  `);
}

/** Every animation recorded since the page loaded. */
export function recorded(page: Page): Promise<Motion[]> {
  return page.evaluate("window.__moved");
}

/**
 * A longhand of an allowed shorthand counts as the shorthand: a transition of `border-color`
 * runs, and is reported, as its four sides.
 */
const allowed = (property: string) =>
  ALLOWED.has(property) ||
  ALLOWED.has(property.replace(/^border-(top|right|bottom|left)-color$/, "border-color"));

/** Each recorded animation that changed a property outside rule 1, for a readable failure. */
export function outsideTheRule(all: Motion[]): string[] {
  return all.flatMap((each) =>
    each.properties
      .filter((property) => !allowed(property))
      .map((property) => `${each.kind} of ${property} on ${each.on}`),
  );
}

/**
 * The layout shift `act` causes, summed over every shift and not only those CLS counts: the
 * Owner's rule covers shifts right after a tap too. Under 0.001 means nothing moved.
 *
 * It starts watching once the page has drawn two frames, so a change laid out before `act` but
 * drawn after the watch began, as a field that grew under typing is on a loaded runner, isn't
 * counted as the act's (#494).
 */
export async function shiftDuring(
  page: Page,
  act: () => Promise<void>,
  settleMs = 600,
): Promise<number> {
  await page.evaluate(async () => {
    await new Promise((drawn) =>
      requestAnimationFrame(() => requestAnimationFrame(drawn)),
    );
    const w = window as unknown as { __shift: number };
    w.__shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        w.__shift += (entry as unknown as { value: number }).value;
    }).observe({ type: "layout-shift" });
  });
  await act();
  await page.waitForTimeout(settleMs);
  return page.evaluate(() => (window as unknown as { __shift: number }).__shift);
}

/** How long a loaded runner holds a page's first draw up, in ms (issues 321 and 337). */
const HELD_UP_MS = 150;

/**
 * Holds the page's main thread for 150 ms in the frame that first draws `selector`, before
 * anything in it moves: what a loaded runner does to a page's first draw (issues 321 and 337).
 * A long-frame check about motion must not count it.
 */
export async function holdUpFirstDraw(context: BrowserContext, selector: string) {
  await context.addInitScript(`
    new MutationObserver((_, watching) => {
      if (!document.querySelector(${JSON.stringify(selector)})) return;
      watching.disconnect();
      const end = performance.now() + ${HELD_UP_MS};
      while (performance.now() < end);
    }).observe(document, { childList: true, subtree: true });
  `);
}

/**
 * The longest main-thread block, in ms, of the animation frames during `act`, counted from the
 * main thread's work (issue 481). Headless runs are noisier than a phone, so a spec reports this
 * and fails only past 100 ms.
 */
export async function longestBlockDuring(
  page: Page,
  act: () => Promise<void>,
): Promise<number> {
  await watchBlocks(page);
  await act();
  await page.waitForTimeout(400);
  return readBlocks(page);
}

/**
 * The longest main-thread block, in ms, of the animation frames while a page change crosses over:
 * from `act` until its View Transition has run (design language 1.6 rules 5 and 10). What the
 * page draws once it has landed, before anything moves again, is its own cost and is not counted,
 * as a page's first draw isn't; an entrance it starts then is measured from its first frame with
 * `longestBlockFromEntrance` (ticket 422).
 */
export async function longestBlockWhileCrossing(
  page: Page,
  act: () => Promise<void>,
): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __crossedAt?: number };
    const root = document.documentElement;
    w.__crossedAt = undefined;
    let crossing = false;
    new MutationObserver((_, watching) => {
      if (root.hasAttribute("data-page-move")) crossing = true;
      else if (crossing) {
        w.__crossedAt = performance.now();
        watching.disconnect();
      }
    }).observe(root, { attributes: true, attributeFilter: ["data-page-move"] });
  });
  await watchBlocks(page);
  await act();
  const crossed = await page.waitForFunction(
    () => (window as unknown as { __crossedAt?: number }).__crossedAt,
  );
  const until = (await crossed.jsonValue()) as number;
  // A frame is reported once it has ended.
  await page.waitForTimeout(400);
  await untilAtRest(page);
  return readBlocks(page, until);
}

/**
 * Waits until nothing on the page moves but its loops, for twice an entrance at most. Reading the
 * main thread's work restarts its recording, and a busy runner takes seconds to hand over what it
 * recorded (issue 481), so a check that reads while an entrance runs, as Up's crossover check
 * does while the sheet slides up, would leave the entrance's later frames unrecorded for the
 * check that looks back at them next (`longestBlockFromEntrance`).
 */
async function untilAtRest(page: Page) {
  await page
    .waitForFunction(
      () =>
        document
          .getAnimations()
          .every(
            (animation) =>
              animation.timeline !== document.timeline ||
              animation.playState !== "running" ||
              animation.effect?.getComputedTiming().iterations ===
                Number.POSITIVE_INFINITY,
          ),
      undefined,
      { timeout: 2 * ENTRANCE_MS },
    )
    // Still moving: the frames after the read keep their clock time, which counts them in full.
    .catch(() => {});
}

/** How long an entrance takes at most: in place within 700 ms (design language 1.6). */
const ENTRANCE_MS = 700;

/**
 * The longest main-thread block, in ms, of the animation frames while something enters (design
 * language 1.6 rule 10, "while something moves"): from the first entrance on an element inside
 * `within` for the 700 ms an entrance takes at most, and during `act`. A frame that ended before
 * the entrance started, such as the page's start or first draw, is the page's own cost and is not
 * counted, however late the test looks (issues 321 and 337). Needs `recordMotion`.
 */
export async function longestBlockFromEntrance(
  page: Page,
  within: string,
  act: () => Promise<void> = async () => {},
): Promise<number> {
  const entered = await page.waitForFunction(
    (within) =>
      (window as unknown as { __starts: Start[] }).__starts.find(
        (start) => !start.loop && start.on.closest(within),
      )?.at,
    within,
  );
  const from = (await entered.jsonValue()) as number;
  await watchBlocks(page, from);
  await act();
  await page.waitForFunction((end) => performance.now() >= end, from + ENTRANCE_MS);
  await page.waitForTimeout(400);
  return readBlocks(page);
}

/** An animation's start, as `recordMotion` notes it: on what, whether it loops, and when. */
interface Start {
  on: Element;
  loop: boolean;
  at: number;
}

/**
 * Keeps the main thread's work of `context`'s pages until it closes, so a frame's block is counted
 * from the work the page did rather than from the clock, which a loaded runner stretches: GitHub's
 * runners made frames of 15 ms of work read 136 to 152 ms (issue 481).
 */
async function keepWorkFor(context: BrowserContext) {
  const browser = context.browser();
  // Only Chromium traces its work, as only it reports long animation frames.
  if (browser?.browserType().name() !== "chromium") return;
  if (!(await keepWork(browser))) return;
  context.once("close", () => {
    void stopKeepingWork(browser);
  });
}

/**
 * Starts keeping the long animation frames from now on, or, given `since`, every frame that ended
 * after it, including those already reported.
 */
async function watchBlocks(page: Page, since?: number) {
  await keepWorkFor(page.context());
  await page.evaluate((since) => {
    const w = window as unknown as {
      __longFrames: Frame[];
      __blocks?: PerformanceObserver;
    };
    w.__blocks?.disconnect();
    w.__longFrames = [];
    w.__blocks = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (since !== undefined && entry.startTime + entry.duration <= since) continue;
        const frame = entry as unknown as {
          blockingDuration: number;
          renderStart: number;
        };
        w.__longFrames.push({
          start: entry.startTime,
          end: entry.startTime + entry.duration,
          renderStart: frame.renderStart,
          clockBlocking: frame.blockingDuration,
        });
      }
    });
    w.__blocks.observe({ type: "long-animation-frame", buffered: since !== undefined });
  }, since);
}

/**
 * The longest block, by the main thread's work, of the frames kept since `watchBlocks`, which
 * then stops keeping; given `until`, of the frames that started before it.
 */
async function readBlocks(page: Page, until?: number): Promise<number> {
  const frames = await page.evaluate((until) => {
    const w = window as unknown as {
      __longFrames: Frame[];
      __blocks?: PerformanceObserver;
    };
    w.__blocks?.disconnect();
    return w.__longFrames.filter((frame) => until === undefined || frame.start < until);
  }, until);
  // No long frame, nothing to count: the trace keeps recording undisturbed.
  if (frames.length === 0) return 0;
  return Math.max(0, ...(await blockingByWork(page, frames)));
}

/** A loop that runs now: an animation that repeats for ever (ticket 239). */
export interface Loop {
  /** The element's aria-label or `data-slot`, and its pseudo-element if the loop is on one. */
  on: string;
  /** The CSS animation's name, or a scripted one's id. */
  name: string;
}

/**
 * Every animation on the page that repeats for ever and is playing now, paused ones left out
 * (design language 1.6, rule 13). A loop that runs while the page is hidden, off-screen or
 * under reduced motion shows up here.
 */
export function runningLoops(page: Page): Promise<Loop[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === "running" &&
          animation.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY,
      )
      .map((animation) => {
        const effect = animation.effect as KeyframeEffect;
        const el = effect.target;
        const label =
          el?.getAttribute("aria-label") ||
          el?.getAttribute("data-slot") ||
          el?.tagName ||
          "";
        return {
          on: `${label}${effect.pseudoElement ?? ""}`,
          name: (animation as CSSAnimation).animationName ?? animation.id,
        };
      }),
  );
}

/**
 * Tells the page it is hidden, or shown again, as a phone does when the Owner switches to
 * another app: `document.visibilityState` reads so, and `visibilitychange` fires.
 */
export async function setPageHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hidden) => {
    const state = hidden ? "hidden" : "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => state,
    });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

/**
 * The layout shift since the page loaded, summed over every shift: for a first draw, where
 * nothing was on the page to watch before it.
 */
export function shiftSinceLoad(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((done) => {
        new PerformanceObserver((list, observer) => {
          observer.disconnect();
          done(
            list
              .getEntries()
              .reduce(
                (sum, entry) => sum + (entry as unknown as { value: number }).value,
                0,
              ),
          );
        }).observe({ type: "layout-shift", buffered: true });
        // With no shift at all the observer never reports.
        setTimeout(() => done(0), 200);
      }),
  );
}

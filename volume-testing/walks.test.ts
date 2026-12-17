import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "vitest";
import { stageLabel } from "../src/server/stage-label.ts";
import type { AppState, Idea, Stage } from "../src/shared/api.ts";
import { editRepo, readRepo } from "../test/fixtures/fake-repo.ts";
import { type Harness, pause, startHarness } from "../test/harness.ts";

// Throwaway random walks over a running k-factory (the Owner, 16 Dec): every flow and odd
// moves, with the data checked after each step. WALKS, STEPS and SEED set the run.
const WALKS = Number(process.env.WALKS ?? 5);
const STEPS = Number(process.env.STEPS ?? 40);
const SEED = Number(process.env.SEED ?? 1);
const OUT = process.env.OUT ?? "/tmp/walks";
// With FAULTS, about one step in six runs while GitHub fails, loses answers or the Host dies
// inside a gh call (the Owner, 17 Dec), then the board's sync heals and the data is checked.
const FAULTS = process.env.FAULTS === "1";
const FAULT_KINDS = ["down", "lost", "fail-path", "crash"] as const;
const FAIL_PATHS = [
  "POST /issues",
  "POST /labels",
  "DELETE /labels",
  "PATCH /issues/",
  "GET /issues",
];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 2 ** 32;
  };
}

interface Finding {
  walk: number;
  step: number;
  kind: string;
  detail: string;
  log: string[];
}

const findings: Finding[] = [];
const faults: Record<string, number> = {};

test(`walks seed ${SEED}`, async () => {
  mkdirSync(OUT, { recursive: true });
  let steps = 0;
  for (let w = Number(process.env.WALK_FROM ?? 0); w < WALKS; w++) {
    const seed = SEED * 1000 + w;
    steps += await walk(seed);
    // Written after every walk, so a long run that stops early still leaves what it found.
    writeFileSync(
      join(OUT, `seed-${SEED}.json`),
      JSON.stringify({ seed: SEED, walks: w + 1, steps, faults, findings }, null, 1),
    );
  }
  console.log(
    `seed ${SEED}: ${WALKS} walks, ${steps} steps, ${findings.length} findings`,
  );
}, 14_400_000);

async function walk(seed: number): Promise<number> {
  const r = rng(seed);
  const pick = <T>(list: readonly T[]): T | undefined =>
    list.length ? list[Math.floor(r() * list.length)] : undefined;
  const h = await startHarness();
  if (process.env.TRACE) writeFileSync(join(OUT, `root-${seed}`), h.root);
  const log: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    log.push(
      `server error: ${args
        .map((a) => (a instanceof Error ? a.stack : String(a)))
        .join(" ")
        .slice(0, 600)}`,
    );
  };
  const say = (line: string) => {
    log.push(line);
    if (process.env.PROGRESS)
      appendFileSync(
        join(OUT, `progress-${SEED}.log`),
        `${new Date().toISOString().slice(11, 19)} w${seed} ${line}\n`,
      );
  };
  const fail = (step: number, kind: string, detail: string) => {
    const gh = kind.startsWith("gh")
      ? h
          .ghCalls()
          .slice(-30)
          .map((c) => `gh ${c.args.join(" ").slice(0, 200)} -> ${c.status}`)
      : [];
    findings.push({ walk: seed, step, kind, detail, log: [...log.slice(-25), ...gh] });
  };
  // What the Owner last made of each Idea's place, where nothing else touched it since.
  const expected = new Map<
    string,
    { stageId: string | null; done: boolean } | "unsure"
  >();
  const folders: string[] = [h.project];
  let step = 0;

  const call = async (method: string, path: string, body?: unknown) => {
    const res = await h.api<Record<string, unknown>>(method, path, body);
    say(`${method} ${path} ${body ? JSON.stringify(body) : ""} -> ${res.status}`);
    if (res.status >= 500) await pause(100);
    if (res.status >= 500)
      fail(
        step,
        "5xx",
        `${method} ${path} ${JSON.stringify(body)} -> ${res.status} ${JSON.stringify(res.body)}`,
      );
    return res;
  };

  try {
    await call("POST", "/api/workspaces", { folder: h.project });
    for (step = 0; step < STEPS; step++) {
      const s = await h.state();
      const ideas = s.ideas;
      const idea = pick(ideas);
      const roll = r();
      const burst = r() < 0.12;
      const actions: Array<() => Promise<void>> = [];
      const count = burst ? 2 + Math.floor(r() * 4) : 1;
      for (let i = 0; i < count; i++) {
        const target = burst && r() < 0.6 ? idea : pick(ideas);
        actions.push(choose(i === 0 ? roll : r(), s, target, burst));
      }
      const fault = FAULTS && r() < 0.17 ? pick(FAULT_KINDS) : undefined;
      if (fault) {
        await faulted(fault, actions);
        for (const id of expected.keys()) expected.set(id, "unsure");
      } else if (burst) {
        say(`-- burst of ${count}`);
        let release: (() => void) | undefined;
        if (r() < 0.5) release = h.holdGh();
        const running = actions.map((each) => each());
        if (release) {
          await pause(50 + r() * 300);
          release();
        }
        await Promise.all(running);
        for (const id of expected.keys()) expected.set(id, "unsure");
      } else {
        await actions[0]();
      }
      await settle(h);
      if (fault) await heal();
      if (process.env.TRACE)
        say(
          `ideas: ${(await h.state()).ideas.map((i) => `${i.id.slice(0, 8)} ${i.title.slice(0, 12)} ${i.issue} parent ${i.parentId?.slice(0, 8)}`).join(" | ")}`,
        );
      const seen = findings.length;
      await check(h, step, burst, true);
      if (findings.length > seen) {
        // GitHub may be a write behind: look again after a pause, and keep only what stays.
        findings.length = seen;
        await pause(3000);
        await settle(h);
        await check(h, step, burst, false);
      }
    }
    // Every walk ends with a restart: the store must come back as it was.
    // An Idea added in the last step may still wait for its Issue: let it open first.
    for (
      let i = 0;
      i < 50 && (await h.state()).ideas.some((each) => !each.issue && !each.issueError);
      i++
    )
      await pause(100);
    await settle(h);
    const before = await h.state();
    await h.restart();
    await settle(h);
    const after = await h.state();
    const same = (x: AppState) =>
      JSON.stringify({
        i: x.ideas.map(({ updatedAt, unsynced, ...rest }) => rest),
        st: x.stages,
        m: x.moves,
        w: x.workspaces.map((ws) => ws.id),
      });
    if (same(before) !== same(after))
      fail(step, "restart", diff(same(before), same(after)));
  } catch (error) {
    fail(step, "crash", String((error as Error).stack ?? error));
  } finally {
    console.error = originalError;
    if (process.env.TRACE)
      cpSync(h.root, join(OUT, `root-${seed}.d`), { recursive: true });
    await h.close();
  }
  return step;

  /** Runs the step's actions while GitHub misbehaves as `fault` says, then puts GitHub right. */
  async function faulted(
    fault: (typeof FAULT_KINDS)[number],
    actions: Array<() => Promise<void>>,
  ) {
    const switches: Record<typeof fault, [string, string]> = {
      down: ["gh-silent", ""],
      lost: ["gh-fail-answers", ""],
      "fail-path": ["gh-fail-path", pick(FAIL_PATHS) ?? ""],
      crash: ["gh-hold-answers", ""],
    };
    const [name, content] = switches[fault];
    say(`-- fault ${fault} ${content}`);
    faults[fault] = (faults[fault] ?? 0) + 1;
    const on = folders.filter(existsSync).map((folder) => join(folder, name));
    for (const file of on) writeFileSync(file, content);
    const off = () => {
      for (const file of on) rmSync(file, { force: true });
    };
    const running = actions.map((each) =>
      each().catch((error) => say(`action failed: ${String(error).slice(0, 200)}`)),
    );
    if (fault === "crash") {
      // Kill the Host once GitHub has made a change and its answer is held, or soon anyway.
      const from = h.ghCalls().length;
      for (let i = 0; i < 20; i++) {
        if (
          h
            .ghCalls()
            .slice(from)
            .some((call) => call.status === undefined)
        )
          break;
        await pause(25);
      }
      await pause(r() * 200);
      say("crash");
      await h.crash(off);
      silentBefore.set(h, h.ghCalls().length);
      await Promise.all(running);
      return;
    }
    await Promise.all(running);
    await settle(h);
    off();
    // Calls GitHub never answered while it was silent stay open for good: settle stops waiting on them.
    if (fault === "down") silentBefore.set(h, h.ghCalls().length);
  }

  /** The board's minute sync, twice: the first links and opens, the second sees it through. */
  async function heal() {
    for (let round = 0; round < 2; round++) {
      for (const w of (await h.state()).workspaces)
        if (existsSync(w.folder)) await call("POST", `/api/workspaces/${w.id}/sync`);
      await settle(h);
    }
    for (const idea of (await h.state()).ideas) {
      const w = (await h.state()).workspaces.find((x) => x.id === idea.workspaceId);
      if (w && existsSync(w.folder) && !idea.doneAt && !idea.issue)
        fail(
          step,
          "no-issue-after-heal",
          `${idea.title}: ${idea.issueError || "no error"}`,
        );
    }
  }

  function choose(
    roll: number,
    s: AppState,
    idea: Idea | undefined,
    burst: boolean,
  ): () => Promise<void> {
    const ws = pick(s.workspaces);
    const stage = pick(s.stages);
    const place = (
      id: string,
      res: { status: number; body: Record<string, unknown> },
    ) => {
      if (res.status !== 200) return;
      const got = (res.body.idea ?? res.body) as Idea;
      if (!burst) expected.set(id, { stageId: got.stageId, done: got.doneAt !== null });
    };
    if (roll < 0.14 || !idea)
      return async () => {
        if (!ws) return;
        const title = pick([
          "Dark mode",
          "Search",
          "  spaced  ",
          "Émoji 🚀",
          "a".repeat(300),
          "Price alerts",
          "x",
        ]);
        const res = await call("POST", `/api/workspaces/${ws.id}/ideas`, {
          title,
          notes: pick(["", "notes", "multi\nline"]),
        });
        if (res.status === 201)
          expected.set(String(res.body.id), { stageId: null, done: false });
      };
    if (roll < 0.36)
      return async () => {
        const to = r() < 0.15 ? null : (stage?.id ?? null);
        place(idea.id, await call("POST", `/api/ideas/${idea.id}/moves`, { to }));
      };
    if (roll < 0.46)
      return async () => {
        const at = s.stages.find((each) => each.id === idea.stageId);
        const route = pick(at?.routes ?? []);
        if (!route) return;
        place(
          idea.id,
          await call("POST", `/api/ideas/${idea.id}/moves`, {
            route: route.id,
            ...(route.toStageId === null && r() < 0.5 ? { stopSessions: true } : {}),
          }),
        );
      };
    if (roll < 0.52)
      return async () => {
        const flow = pick(s.flows);
        if (!flow) return;
        place(
          idea.id,
          await call("POST", `/api/ideas/${idea.id}/moves`, { flowId: flow.id }),
        );
      };
    if (roll < 0.57)
      return async () => {
        const res = await call(
          "POST",
          `/api/ideas/${idea.id}/finish`,
          r() < 0.5 ? { stopSessions: true } : undefined,
        );
        if (res.status === 200 && !burst)
          expected.set(idea.id, {
            stageId: (res.body as unknown as Idea).stageId,
            done: true,
          });
      };
    if (roll < 0.61)
      return async () => {
        const res = await call("DELETE", `/api/ideas/${idea.id}`);
        if (res.status === 204) expected.delete(idea.id);
      };
    if (roll < 0.66)
      return async () => {
        await call(
          "PATCH",
          `/api/ideas/${idea.id}`,
          r() < 0.5
            ? { title: pick(["Renamed", "Another name", " "]) }
            : { notes: pick(["", "new notes", "## heading"]) },
        );
      };
    if (roll < 0.71)
      return async () => {
        await call("POST", `/api/ideas/${idea.id}/sessions`, {
          policy: pick(["fresh", "continue"]),
        });
      };
    if (roll < 0.75)
      return async () => {
        const session = pick(s.sessions.filter((each) => each.ideaId === idea.id));
        if (!session) return;
        if (r() < 0.5)
          await call("POST", `/api/sessions/${session.id}/messages`, {
            text: "carry on",
          });
        else await call("DELETE", `/api/sessions/${session.id}`);
      };
    if (roll < 0.79)
      return async () => {
        const flow = pick(
          s.flows.filter((f) => ["Decide", "Prototype", "Research"].includes(f.name)),
        );
        await call("POST", `/api/ideas/${idea.id}/children`, {
          title: "Which store?",
          flowId: flow?.id,
        });
      };
    if (roll < 0.9)
      return async () => {
        // GitHub's side: someone relabels, closes, reopens or retitles the Issue, then a sync.
        const w = s.workspaces.find((each) => each.id === idea.workspaceId);
        const number = Number(idea.issue.replace("#", ""));
        if (!w || !number || !existsSync(w.folder)) return;
        const what = Math.floor(r() * 4);
        const label = stageLabel((pick(s.stages) as Stage).name).name;
        editRepo(w.folder, (repo) => {
          const issue = repo.issues.find((each) => each.number === number);
          if (!issue) return;
          if (what === 0)
            issue.labels = [
              ...issue.labels.filter((l) => !l.startsWith("stage:")),
              label,
            ];
          if (what === 1) {
            issue.state = "closed";
            issue.stateReason = "completed";
          }
          if (what === 2) {
            issue.state = "open";
            issue.stateReason = null;
          }
          if (what === 3) issue.title = "Retitled on GitHub";
        });
        say(`github: issue ${number} change ${what} ${label}`);
        expected.set(idea.id, "unsure");
        await call("POST", `/api/workspaces/${w.id}/sync`);
      };
    if (roll < 0.94)
      return async () => {
        // The Pipeline: rename, add, or delete a Stage; add a Route.
        const which = Math.floor(r() * 4);
        if (!stage) return;
        if (which === 0)
          await call("PATCH", `/api/stages/${stage.id}`, {
            name: pick(["Grill", "Spec 2", "Build", "Review!"]),
          });
        if (which === 1)
          await call("POST", "/api/stages", { name: pick(["Extra", "Polish"]) });
        if (which === 2) {
          await call("DELETE", `/api/stages/${stage.id}`);
          for (const id of expected.keys()) expected.set(id, "unsure");
        }
        if (which === 3)
          await call("POST", `/api/stages/${stage.id}/routes`, {
            name: "Odd way",
            to: pick(s.stages)?.id ?? null,
          });
      };
    // A restart inside a burst would cut off the burst's own requests: the driver's fault, not the app's.
    if (roll < 0.955 && !burst)
      return async () => {
        // The Host restarts mid-walk, now and then with tmux gone too.
        const reboot = r() < 0.3;
        say(`restart reboot=${reboot}`);
        await h.restart({ reboot });
      };
    if (roll < 0.965)
      return async () => {
        // A Workspace's folder goes away, or comes back.
        const w = pick(s.workspaces.filter((each) => each.folder !== h.project));
        if (!w) return;
        const { renameSync } = await import("node:fs");
        if (existsSync(w.folder)) renameSync(w.folder, `${w.folder}.away`);
        else if (existsSync(`${w.folder}.away`)) renameSync(`${w.folder}.away`, w.folder);
        say(`folder toggled ${w.folder}`);
        await call("POST", `/api/workspaces/${w.id}/sync`);
      };
    if (roll < 0.975)
      return async () => {
        const folder = join(h.root, "projects", `p${folders.length}`);
        mkdirSync(folder, { recursive: true });
        folders.push(folder);
        await call("POST", "/api/workspaces", { folder });
      };
    return async () => {
      if (!ws || s.workspaces.length < 2) return;
      await call("DELETE", `/api/workspaces/${ws.id}`);
      for (const each of s.ideas.filter((i) => i.workspaceId === ws.id))
        expected.delete(each.id);
    };
  }

  async function check(h: Harness, step: number, burst: boolean, _first: boolean) {
    const s = await h.state();
    const ws = new Set(s.workspaces.map((x) => x.id));
    const stages = new Map(s.stages.map((x) => [x.id, x]));
    const flows = new Set(s.flows.map((x) => x.id));
    const ideas = new Map(s.ideas.map((x) => [x.id, x]));
    for (const idea of s.ideas) {
      if (!ws.has(idea.workspaceId))
        fail(step, "ref", `idea ${idea.title} in gone workspace`);
      if (idea.stageId !== null && !stages.has(idea.stageId))
        fail(step, "ref", `idea ${idea.title} at gone stage ${idea.stageId}`);
      if (idea.flowId !== null && !flows.has(idea.flowId))
        fail(step, "ref", `idea ${idea.title} on gone flow`);
      if (idea.parentId !== null && !ideas.has(idea.parentId))
        fail(step, "ref", `idea ${idea.title} under gone parent`);
      const want = expected.get(idea.id);
      if (want && want !== "unsure") {
        if (want.stageId !== idea.stageId || want.done !== (idea.doneAt !== null))
          fail(
            step,
            "place",
            `${idea.title}: expected ${JSON.stringify(want)}, is ${JSON.stringify({ stageId: idea.stageId, done: idea.doneAt !== null })}`,
          );
      }
    }
    for (const session of s.sessions) {
      if (session.ideaId && !ideas.has(session.ideaId) && session.state === "running")
        fail(step, "orphan-session", `session ${session.id} of gone idea still running`);
    }
    // GitHub agreement.
    for (const w of s.workspaces) {
      if (!existsSync(w.folder)) continue;
      const repo = readRepo(w.folder);
      const mine = s.ideas.filter((i) => i.workspaceId === w.id);
      const numbers = new Map<string, number>();
      for (const idea of mine) {
        if (!idea.issue) {
          if (idea.stageId !== null && !idea.issueError)
            fail(
              step,
              "no-issue",
              `${idea.title} on the Pipeline with no Issue and no error`,
            );
          continue;
        }
        numbers.set(idea.issue, (numbers.get(idea.issue) ?? 0) + 1);
        const issue = repo.issues.find((each) => `#${each.number}` === idea.issue);
        if (!issue) {
          fail(step, "gh-missing", `${idea.title} names ${idea.issue}, not in the repo`);
          continue;
        }
        if (idea.notApplied.length || idea.issueError || w.syncError) continue;
        const stageLabels = issue.labels.filter((l) => l.startsWith("stage:"));
        const wantLabel = idea.stageId
          ? [stageLabel(stages.get(idea.stageId)?.name ?? "?").name]
          : [];
        if (
          JSON.stringify(stageLabels) !== JSON.stringify(wantLabel) &&
          idea.doneAt === null
        )
          fail(
            step,
            "gh-label",
            `${idea.title} ${idea.issue}: board ${JSON.stringify(wantLabel)}, GitHub ${JSON.stringify(stageLabels)}`,
          );
        if ((issue.state === "closed") !== (idea.doneAt !== null))
          fail(
            step,
            "gh-state",
            `${idea.title} ${idea.issue}: done=${idea.doneAt !== null}, GitHub ${issue.state}`,
          );
        if (issue.title !== idea.title)
          fail(
            step,
            "gh-title",
            `${idea.issue}: board "${idea.title}", GitHub "${issue.title}"`,
          );
        if (!issue.labels.includes("idea"))
          fail(step, "gh-idea-label", `${idea.issue} lost its idea label`);
      }
      for (const [issue, n] of numbers)
        if (n > 1) fail(step, "gh-dup", `${issue} on ${n} ideas`);
      for (const issue of repo.issues) {
        if (issue.state !== "open" || !issue.labels.includes("idea")) continue;
        if (!mine.some((i) => i.issue === `#${issue.number}`))
          fail(
            step,
            "gh-orphan",
            `open issue #${issue.number} "${issue.title}" has no idea`,
          );
      }
    }
    void burst;
  }
}

/** Waits until every gh call has answered and the state holds still. */
/** Per harness, how many of its GitHub calls came before GitHub last went silent. */
const silentBefore = new WeakMap<Harness, number>();

async function settle(h: Harness) {
  let last = "";
  let still = 0;
  for (let i = 0; i < 200; i++) {
    const calls = h.ghCalls();
    const open = calls
      .slice(silentBefore.get(h) ?? 0)
      .some((call) => call.status === undefined);
    const s = await h.state();
    // The call count too: a gh call shows only once its process has started, so a write queued
    // behind the last one can leave a short gap with no call open.
    const now = JSON.stringify({
      n: calls.length,
      i: s.ideas.map(({ updatedAt, ...x }) => x),
      s: s.sessions.map((x) => [x.id, x.state]),
    });
    if (!open && now === last) {
      if (++still >= 8) return;
    } else still = 0;
    last = now;
    await pause(100);
  }
}

function diff(a: string, b: string): string {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return `at ${i}: before …${a.slice(Math.max(0, i - 80), i + 120)}… after …${b.slice(Math.max(0, i - 80), i + 120)}…`;
}

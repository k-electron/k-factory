/**
 * Ticket 576: the Builders view's worktree scan, run from the repo. Each worktree of a k-factory
 * clone is one agent, its stage decided from facts: its PR and CI, its commits and changes, and
 * whether anything still works in it.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { rebuild, scanBox, settle } from "../scripts/roadmap/builders.ts";
import { load } from "../scripts/roadmap/files.ts";
import type { Agent, Box } from "../scripts/roadmap/model.ts";
import { gitEnv } from "../src/server/git-env.ts";

let root: string;
let dir: string;
let repo: string;
const NOW = Date.now();

function git(cwd: string, ...args: string[]) {
  execFileSync("git", args, {
    cwd,
    stdio: "ignore",
    env: gitEnv({
      GIT_AUTHOR_NAME: "Builder",
      GIT_AUTHOR_EMAIL: "builder@example.com",
      GIT_COMMITTER_NAME: "Builder",
      GIT_COMMITTER_EMAIL: "builder@example.com",
    }),
  });
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "kf-builders-"));
  dir = join(root, "data");
  repo = join(root, "k-factory");
  mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(join(repo, "README.md"), "# k-factory\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "First");
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** A worktree of the clone on a new branch, under `wt/<name>`. */
function worktree(name: string, branch: string): string {
  const path = join(root, "wt", name);
  git(repo, "worktree", "add", "-q", "-b", branch, path, "main");
  return path;
}

/** The roadmap's pull requests, as the generator writes them. */
function roadmapWith(
  prs: Record<string, unknown>[],
  items: Record<string, unknown> = {},
) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "roadmap.json"),
    JSON.stringify({
      prs: Object.fromEntries(prs.map((pr) => [String(pr.n), pr])),
      items,
    }),
  );
}

const scan = (cwds: string[] = []) =>
  scanBox(dir, "main", [repo], { now: NOW, cwds, sessionAt: 0 });

describe("the worktree scan", () => {
  test("the main clone on main is not an agent; a fresh worktree is idle", () => {
    worktree("t12", "ticket-12-fresh");
    expect(Object.keys(scan())).toEqual(["t12"]);
    expect(scan().t12).toMatchObject({
      stage: "idle",
      issue: 12,
      branch: "ticket-12-fresh",
      note: "worktree made, no changes yet",
      source: "scan",
      alive: false,
    });
  });

  test("a worktree with commits ahead or changed files is building", () => {
    const path = worktree("t40", "ticket-40-build");
    writeFileSync(join(path, "a.txt"), "a\n");
    git(path, "add", "-A");
    git(path, "commit", "-q", "-m", "A");
    writeFileSync(join(path, "b.txt"), "b\n");
    expect(scan().t40).toMatchObject({
      stage: "implement",
      issue: 40,
      note: "1 commit ahead, 1 file changed",
    });
  });

  test("an open PR's CI sets the stage: red is fixing CI, running is in CI, green is merging", () => {
    worktree("a", "ticket-1-a");
    worktree("b", "ticket-2-b");
    worktree("c", "ticket-3-c");
    roadmapWith([
      { n: 101, state: "open", branch: "ticket-1-a", ci: "red", issues: [1] },
      { n: 102, state: "open", branch: "ticket-2-b", ci: "running", issues: [2] },
      { n: 103, state: "open", branch: "ticket-3-c", ci: "green", issues: [3] },
    ]);
    const agents = scan();
    expect([agents.a?.stage, agents.b?.stage, agents.c?.stage]).toEqual([
      "fix-ci",
      "ci",
      "merge",
    ]);
    expect(agents.a?.pr).toBe(101);
  });

  test("a merged PR is done, with the worktree still on disk", () => {
    worktree("t7", "ticket-7-merged");
    roadmapWith([
      {
        n: 107,
        state: "merged",
        branch: "ticket-7-merged",
        merged: new Date(NOW - 60_000).toISOString().replace(/\.\d{3}Z$/, "Z"),
      },
    ]);
    expect(scan().t7).toMatchObject({
      stage: "done",
      note: "PR #107 merged; worktree still on disk",
    });
  });

  test("a running process in the worktree makes it alive", () => {
    const path = worktree("t9", "ticket-9-live");
    expect(scan([join(path, "src")]).t9?.alive).toBe(true);
  });

  test("a process seen through a symlinked folder is in the worktree too, as on a Mac's /var", () => {
    worktree("t9", "ticket-9-live");
    const link = join(root, "linked");
    symlinkSync(join(root, "wt"), link);
    expect(scan([join(link, "t9", "src")]).t9?.alive).toBe(true);
    expect(scan([join(link, "t9")]).t9?.alive).toBe(true);
  });

  test("run from a git hook, where git points at the pushing repo, it still reads each clone", () => {
    worktree("t12", "ticket-12-fresh");
    const elsewhere = join(root, "elsewhere");
    mkdirSync(elsewhere);
    git(elsewhere, "init", "-q", "-b", "main");
    const saved = { dir: process.env.GIT_DIR, tree: process.env.GIT_WORK_TREE };
    process.env.GIT_DIR = join(elsewhere, ".git");
    process.env.GIT_WORK_TREE = elsewhere;
    try {
      expect(Object.keys(scan())).toEqual(["t12"]);
    } finally {
      for (const [name, value] of [
        ["GIT_DIR", saved.dir],
        ["GIT_WORK_TREE", saved.tree],
      ] as const) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });

  test("the scan is written for the merge, and builders.json lists the box with its agents", () => {
    worktree("t12", "ticket-12-fresh");
    scan();
    const boxes = rebuild(dir, NOW);
    expect(boxes.map((box) => box.box)).toEqual(["main"]);
    expect(boxes[0]?.agents.map((a) => a.agent)).toEqual(["t12"]);
    expect(load<{ builders?: Box[] }>(join(dir, "builders.json"), {}).builders).toEqual(
      boxes,
    );
  });
});

describe("settling an agent from facts", () => {
  const old = new Date(NOW - 90 * 60_000).toISOString();
  const agent = (extra: Agent = {}): Agent => ({
    agent: "t5",
    stage: "implement",
    lastActivity: old,
    updated: old,
    alive: false,
    ...extra,
  });

  test("a merged PR or a closed issue means done, whatever the agent last said", () => {
    expect(
      settle(agent({ pr: 5 }), { "5": { state: "merged" } }, {}, false, false, NOW),
    ).toMatchObject({
      stage: "done",
      was: "implement",
      why: "PR #5 merged",
    });
    expect(
      settle(agent({ issue: 5 }), {}, { "5": { state: "closed" } }, false, false, NOW),
    ).toMatchObject({
      stage: "done",
      why: "issue #5 closed",
    });
  });

  test("nothing touched for 30 minutes with the builder quiet is stopped", () => {
    expect(settle(agent(), {}, {}, false, false, NOW)).toMatchObject({
      stage: "stopped",
      why: "nothing touched it for 30+ minutes and the builder is quiet on this box",
    });
  });

  test("with the builder active on the box, a worktree touched in 3 hours still works", () => {
    expect(settle(agent(), {}, {}, false, true, NOW)).toMatchObject({
      stage: "implement",
    });
  });

  test("a stopped box stops every agent on it", () => {
    expect(settle(agent({ alive: true }), {}, {}, true, true, NOW)).toMatchObject({
      stage: "stopped",
      why: "its box stopped",
    });
  });
});

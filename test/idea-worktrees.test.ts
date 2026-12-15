import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { gitEnv } from "../src/server/git-env.ts";
import { worktreeName } from "../src/server/idea-worktree.ts";
import type { Idea, MoveResponse, RecoverView, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * Ticket 655: an Idea's Sessions open in its own worktree, which Claude Code makes with
 * `--worktree` from the Workspace's folder (docs/grills/2026-12-15-idea-worktrees.md).
 */

let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: h.project, encoding: "utf8", env: gitEnv() });

/** The Workspace folder as a git checkout with one commit. */
function checkout(): void {
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test Owner");
  git("config", "user.email", "owner@example.invalid");
  writeFileSync(join(h.project, "notes.md"), "first\n");
  // The stand-in GitHub keeps its Issues in the folder.
  writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
  git("add", ".");
  git("commit", "-q", "-m", "Start");
}

async function workspace(): Promise<Workspace> {
  return (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project })).body;
}

async function idea(workspaceId: string, title: string): Promise<Idea> {
  return (await h.api<Idea>("POST", `/api/workspaces/${workspaceId}/ideas`, { title }))
    .body;
}

async function stageId(name: string): Promise<string> {
  const found = (await h.state()).stages.find((each) => each.name === name);
  if (!found) throw new Error(`No Stage ${name}`);
  return found.id;
}

/** Moves the Idea to `stage` and waits until its Session's Prompt is typed in. */
async function moveTo(ideaId: string, stage: string): Promise<string> {
  const moved = await h.api<MoveResponse>("POST", `/api/ideas/${ideaId}/moves`, {
    to: await stageId(stage),
  });
  const sessionId = moved.body.sessionId as string;
  await eventually(async () => expect(await h.screen(sessionId)).toContain("/"));
  return sessionId;
}

/** The Idea as the board has it now. */
async function current(ideaId: string): Promise<Idea> {
  const found = (await h.state()).ideas.find((each) => each.id === ideaId);
  if (!found) throw new Error(`No Idea ${ideaId}`);
  return found;
}

/** The value after `flag` in a launch's arguments, or undefined. */
function flagValue(args: string[], flag: string): string | undefined {
  const at = args.indexOf(flag);
  return at >= 0 ? args[at + 1] : undefined;
}

function launches(count: number) {
  return eventually(() => {
    const all = h.launches();
    expect(all).toHaveLength(count);
    return all;
  });
}

const worktreeOf = (name: string) => join(h.project, ".claude", "worktrees", name);

describe("the worktree's name", () => {
  test("is the Issue's number and the title in lower case", () => {
    expect(worktreeName({ id: "a1b2c3d4-e5f6", issue: "#41", title: "Dark mode!" })).toBe(
      "idea-41-dark-mode",
    );
  });

  test("is the id's first eight characters with no Issue, and the title cut to whole words within 40", () => {
    expect(
      worktreeName({
        id: "a1b2c3d4-e5f6",
        issue: "",
        title: "  Sync the board's Ideas -- with GitHub's Issues, every minute, quietly ",
      }),
    ).toBe("idea-a1b2c3d4-sync-the-board-s-ideas-with-github-s");
  });

  test("reads an Issue given as a link", () => {
    expect(
      worktreeName({
        id: "x",
        issue: "https://github.com/example/shop/issues/7",
        title: "Ünïcode only ✓",
      }),
    ).toBe("idea-7-n-code-only");
  });
});

describe("Sessions of an Idea in a git Workspace", () => {
  test("two Ideas' first Sessions each open in a worktree of their own", async () => {
    checkout();
    const ws = await workspace();
    const first = await idea(ws.id, "Dark mode");
    const second = await idea(ws.id, "Faster sync");
    await moveTo(first.id, "Grill");
    await moveTo(second.id, "Grill");
    const [a, b] = await launches(2);
    const names = [
      flagValue(a?.args ?? [], "--worktree"),
      flagValue(b?.args ?? [], "--worktree"),
    ];
    expect(names[0]).toMatch(/^idea-\d+-dark-mode$/);
    expect(names[1]).toMatch(/^idea-\d+-faster-sync$/);
    expect(a?.cwd).toBe(worktreeOf(names[0] ?? ""));
    expect(b?.cwd).toBe(worktreeOf(names[1] ?? ""));
    // Each on its own branch, and the Workspace's own checkout is as it was.
    expect(git("branch", "--list", "worktree-idea-*").trim().split("\n")).toHaveLength(2);
    expect(git("symbolic-ref", "--short", "HEAD").trim()).toBe("main");
    expect(git("status", "--porcelain=v1", "--untracked-files=all")).toBe("");
    // The Idea says its branch.
    expect((await current(first.id)).branch).toBe(`worktree-${names[0]}`);
  });

  test("a later Session of the Idea, Fresh or Continue, opens in the same worktree", async () => {
    checkout();
    const ws = await workspace();
    const created = await idea(ws.id, "Dark mode");
    await moveTo(created.id, "Grill");
    const [first] = await launches(1);
    const name = flagValue(first?.args ?? [], "--worktree");
    expect(name).toBeDefined();
    // Chart carries on the Grill's conversation; Build is Fresh.
    await moveTo(created.id, "Chart");
    await moveTo(created.id, "Build");
    const all = h.launches();
    for (const each of all) {
      expect(flagValue(each.args, "--worktree")).toBe(name);
      expect(each.cwd).toBe(worktreeOf(name ?? ""));
    }
  });

  test("an Idea that had a conversation before keeps the Workspace's folder", async () => {
    const ws = await workspace();
    const created = await idea(ws.id, "Dark mode");
    await moveTo(created.id, "Grill");
    checkout();
    const ended = (await h.state()).sessions.find((each) => each.ideaId === created.id);
    await h.api("DELETE", `/api/sessions/${ended?.id}`);
    await h.api("POST", `/api/ideas/${created.id}/sessions`, { policy: "fresh" });
    const all = await launches(2);
    for (const each of all) {
      expect(each.args).not.toContain("--worktree");
      expect(each.cwd).toBe(h.project);
    }
    expect((await current(created.id)).branch).toBe("");
  });

  test("a Workspace whose folder isn't a git repo opens Sessions in its folder", async () => {
    const ws = await workspace();
    const created = await idea(ws.id, "Dark mode");
    await moveTo(created.id, "Grill");
    const [launch] = await launches(1);
    expect(launch?.args).not.toContain("--worktree");
    expect(launch?.cwd).toBe(h.project);
  });

  test("a repo with no commit yet opens Sessions in the folder", async () => {
    git("init", "-q", "-b", "main");
    const ws = await workspace();
    await moveTo((await idea(ws.id, "Dark mode")).id, "Grill");
    const [launch] = await launches(1);
    expect(launch?.args).not.toContain("--worktree");
    expect(launch?.cwd).toBe(h.project);
  });

  test("the worktrees never show as untracked in the Workspace's checkout", async () => {
    checkout();
    const ws = await workspace();
    await moveTo((await idea(ws.id, "Dark mode")).id, "Grill");
    await launches(1);
    const exclude = readFileSync(join(h.project, ".git", "info", "exclude"), "utf8");
    expect(exclude.split("\n")).toContain("/.claude/worktrees/");
    expect(git("status", "--porcelain=v1", "--untracked-files=all")).toBe("");
  });
});

describe("Finish and Recover with a worktree", () => {
  const finish = (ideaId: string) =>
    h.api<Idea>("POST", `/api/ideas/${ideaId}/finish`, { stopSessions: true });

  async function started(title: string) {
    checkout();
    const ws = await workspace();
    const created = await idea(ws.id, title);
    await moveTo(created.id, "Grill");
    const [launch] = await launches(1);
    const name = flagValue(launch?.args ?? [], "--worktree") ?? "";
    return { idea: created, folder: worktreeOf(name), branch: `worktree-${name}` };
  }

  test("Finish removes a worktree with nothing unsaved, and its branch", async () => {
    const { idea: created, folder, branch } = await started("Dark mode");
    expect(existsSync(folder)).toBe(true);
    expect((await finish(created.id)).status).toBe(200);
    await eventually(() => expect(existsSync(folder)).toBe(false));
    expect(git("branch", "--list", branch).trim()).toBe("");
  });

  test("Finish keeps a worktree with unsaved work, and Recover lists it", async () => {
    const { idea: created, folder, branch } = await started("Dark mode");
    writeFileSync(join(folder, "plan.md"), "a new file\n");
    await finish(created.id);
    const recover = await h.api<RecoverView>("GET", `/api/ideas/${created.id}/recover`);
    expect(recover.body.changes).toEqual({
      files: [expect.objectContaining({ path: "plan.md" })],
    });
    expect(existsSync(folder)).toBe(true);
    expect(git("branch", "--list", branch).trim()).not.toBe("");
  });

  test("Finish keeps a worktree whose branch has a commit on no remote", async () => {
    const { idea: created, folder, branch } = await started("Dark mode");
    writeFileSync(join(folder, "plan.md"), "a new file\n");
    execFileSync("git", ["add", "plan.md"], { cwd: folder, env: gitEnv() });
    execFileSync("git", ["commit", "-q", "-m", "Plan"], { cwd: folder, env: gitEnv() });
    await finish(created.id);
    // Give a removal the time it would take, then check nothing went.
    await new Promise((done) => setTimeout(done, 500));
    expect(existsSync(folder)).toBe(true);
    expect(git("branch", "--list", branch).trim()).not.toBe("");
  });
});

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { gitEnv } from "../src/server/git-env.ts";
import type { Idea, RecoverView, Workspace } from "../src/shared/api.ts";
import type { TranscriptPage } from "../src/shared/transcript.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * #152: Recover lists every conversation an Idea had and carries on in any of them, and saves the
 * Workspace folder's unsaved work to a rescue branch without touching anything else.
 */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

const CARRY_ON = "Carry on where you stopped. Check the working tree first.";

async function stageId(name: string): Promise<string> {
  const stage = (await h.state()).stages.find((s) => s.name === name);
  if (!stage) throw new Error(`no Stage ${name}`);
  return stage.id;
}

/** A new Idea moved to Grill, with its Grill Session ready. */
async function grilling(folder = h.project): Promise<{ idea: Idea; sessionId: string }> {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder })).body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "Faster sync" })
  ).body;
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.id}/moves`,
    {
      to: await stageId("Grill"),
    },
  );
  const { sessionId } = moved.body;
  await eventually(async () =>
    expect(await h.screen(sessionId)).toContain("/grill-with-docs"),
  );
  return { idea, sessionId };
}

/**
 * Where the Idea's work is: its own worktree in a git Workspace (ticket 655), else the
 * Workspace's folder.
 */
async function workOf(ideaId: string, folder = h.project): Promise<string> {
  const found = (await h.state()).ideas.find((each) => each.id === ideaId);
  return found?.worktree ? join(folder, ".claude", "worktrees", found.worktree) : folder;
}

/** Sends a line in the Session's conversation, so Claude Code saves it. */
async function say(sessionId: string, line: string): Promise<void> {
  await h.send(sessionId, line);
  await eventually(async () =>
    expect(await h.screen(sessionId)).toContain(`got: ${line}`),
  );
}

/** The conversation and transcript the Session's Claude Code reported, once it is not `other`. */
async function reported(sessionId: string, other = "") {
  return eventually(async () => {
    const seen = await h.tmux.reported(sessionId);
    expect(seen?.conversation).toMatch(/^[0-9a-f-]{36}$/);
    expect(seen?.conversation).not.toBe(other);
    expect(seen?.transcript).not.toBe("");
    return seen as { conversation: string; transcript: string };
  });
}

const recover = (ideaId: string) =>
  h.api<RecoverView>("GET", `/api/ideas/${ideaId}/recover`).then((r) => r.body);

describe("Recover lists an Idea's conversations (#152)", () => {
  test("newest first, with Stage, model, and whether each transcript is still on disk", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500); // k-factory's poll keeps what was reported
    await h.send(sessionId, "/clear");
    const second = await reported(sessionId, first.conversation);
    await say(sessionId, "after the clear");
    await pause(500);
    rmSync(first.transcript);

    const { conversations } = await recover(idea.id);
    expect(conversations).toEqual([
      expect.objectContaining({
        conversationId: second.conversation,
        stage: "Grill",
        model: "opus",
        transcript: "on-disk",
      }),
      expect.objectContaining({
        conversationId: first.conversation,
        stage: "Grill",
        model: "opus",
        transcript: "missing",
      }),
    ]);
    expect(conversations[0]?.seenAt).toBeGreaterThanOrEqual(
      conversations[1]?.seenAt ?? 0,
    );
  });

  test("carries on in the chosen conversation, in a new Session at the Idea's Stage", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500);
    await h.api("DELETE", `/api/sessions/${sessionId}`);

    const resumed = await h.api<{ sessionId: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/carry-on`,
      { conversationId: first.conversation },
    );
    expect(resumed.status).toBe(201);
    expect(resumed.body.sessionId).not.toBe(sessionId);
    const launch = await eventually(() => {
      const last = h.launches().at(-1);
      expect(h.launches()).toHaveLength(2);
      expect(last?.pastes).toEqual([CARRY_ON]);
      return last;
    });
    expect(launch?.args).toEqual(
      expect.arrayContaining(["--resume", first.conversation]),
    );
    const session = (await h.state()).sessions.find(
      (s) => s.id === resumed.body.sessionId,
    );
    expect(session).toMatchObject({ ideaId: idea.id, stageId: await stageId("Grill") });
  });

  test("won't carry on in a conversation a running Session is in", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500);
    const refused = await h.api<{ error: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/carry-on`,
      { conversationId: first.conversation },
    );
    expect(refused.status).toBe(409);
    expect(refused.body.error).toContain("running");
  });

  test("a conversation carried on in is listed once", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500);
    await h.api("DELETE", `/api/sessions/${sessionId}`);
    const resumed = await h.api<{ sessionId: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/carry-on`,
      { conversationId: first.conversation },
    );
    await reported(resumed.body.sessionId);
    await pause(500);

    const listed = (await recover(idea.id)).conversations.map((c) => c.conversationId);
    expect(listed).toEqual([first.conversation]);
  });

  test("won't carry on in a conversation the Idea never had", async () => {
    const { idea } = await grilling();
    const refused = await h.api("POST", `/api/ideas/${idea.id}/recover/carry-on`, {
      conversationId: "00000000-0000-4000-8000-000000000000",
    });
    expect(refused.status).toBe(404);
  });
});

describe("Recover shows what each conversation said (ticket 267)", () => {
  test("each conversation carries the start of its last reply, so two at one Stage differ", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "keep the plan with tabs");
    const first = await reported(sessionId);
    await pause(500);
    await h.send(sessionId, "/clear");
    await reported(sessionId, first.conversation);
    await say(sessionId, "try the plan with a drawer");
    await pause(500);

    const { conversations } = await recover(idea.id);
    expect(conversations.map((c) => c.lastReply)).toEqual([
      "Made-up reply to: try the plan with a drawer",
      "Made-up reply to: keep the plan with tabs",
    ]);
  });

  test("each conversation says how it ended: cleared, exited, closed, or not yet", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500);
    await h.send(sessionId, "/clear");
    await reported(sessionId, first.conversation);
    await say(sessionId, "second thoughts");
    await pause(500);
    expect((await recover(idea.id)).conversations.map((c) => c.ended)).toEqual([
      null, // its Session still runs in it
      { kind: "cleared" },
    ]);

    await h.send(sessionId, "/fail");
    await eventually(async () =>
      expect((await recover(idea.id)).conversations[0]?.ended).toEqual({
        kind: "exited",
        code: 1,
        signal: null,
      }),
    );
    await h.api("DELETE", `/api/sessions/${sessionId}`);
    expect((await recover(idea.id)).conversations[0]?.ended).toEqual({
      kind: "closed",
    });
  });

  test("the excerpt is plain words, cut short, and absent where the transcript is", async () => {
    const { idea, sessionId } = await grilling();
    await h.send(sessionId, "/transcript markdown");
    const first = await reported(sessionId);
    await pause(500);
    await h.send(sessionId, "/clear");
    await reported(sessionId, first.conversation);
    await h.send(sessionId, "/transcript many");
    await pause(500);
    await h.send(sessionId, "/clear");
    await pause(500);

    const [empty, many, markdown] = (await recover(idea.id)).conversations;
    expect(empty?.lastReply).toBeNull(); // nothing said yet
    expect(many?.lastReply).toMatch(/^Made-up answer 45: more made-up words/);
    expect(many?.lastReply?.length).toBeLessThanOrEqual(200);
    expect(many?.lastReply).toMatch(/…$/);
    expect(markdown?.lastReply).toBe(
      "Made-up plan Tidy the made-up notes Read notes/plan.md again const answer = 42; The made-up guide is at https://links.example.test/guide and <b>not html</b> stays text.",
    );

    rmSync(first.transcript);
    const gone = (await recover(idea.id)).conversations.at(-1);
    expect(gone).toMatchObject({ transcript: "missing", lastReply: null });
  });

  test("a past conversation reads as a Transcript, page by page", async () => {
    const { idea, sessionId } = await grilling();
    await h.send(sessionId, "/transcript many");
    const first = await reported(sessionId);
    await pause(500);
    await h.send(sessionId, "/clear");
    await say(sessionId, "something else");
    await pause(500);
    const path = `/api/ideas/${idea.id}/recover/conversations/${first.conversation}/transcript`;

    const latest = (await h.api<TranscriptPage>("GET", path)).body;
    if (latest.status !== "ok") throw new Error(latest.status);
    expect(JSON.stringify(latest.turns.at(-1))).toContain("made-up question 45");
    expect(JSON.stringify(latest.turns)).not.toContain("something else");
    expect(latest.before).not.toBeNull();
    const earlier = (
      await h.api<TranscriptPage>(
        "GET",
        `${path}?before=${encodeURIComponent(latest.before ?? "")}`,
      )
    ).body;
    if (earlier.status !== "ok") throw new Error(earlier.status);
    expect(JSON.stringify(earlier.turns)).not.toContain("made-up question 45");
    expect(earlier.turns.length).toBeGreaterThan(0);
  });

  test("a conversation whose transcript is gone can't be read, and one the Idea never had is not found", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500);
    rmSync(first.transcript);
    const base = `/api/ideas/${idea.id}/recover/conversations`;

    const gone = await h.api<TranscriptPage>(
      "GET",
      `${base}/${first.conversation}/transcript`,
    );
    expect(gone.body).toEqual({ status: "unreadable" });
    const never = await h.api(
      "GET",
      `${base}/00000000-0000-4000-8000-000000000000/transcript`,
    );
    expect(never.status).toBe(404);
  });
});

describe("Recover saves the unsaved work to a branch (#152)", () => {
  /** Where git runs: the Workspace's folder, then the Idea's worktree once it has one. */
  let here = "";
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: here || h.project,
      encoding: "utf8",
      env: gitEnv(),
    });
  beforeEach(() => {
    here = "";
  });

  /** The Workspace folder as a git checkout with one commit. */
  function checkout(): void {
    git("init", "-q", "-b", "main");
    git("config", "user.name", "Test Owner");
    git("config", "user.email", "owner@example.invalid");
    writeFileSync(join(h.project, "notes.md"), "first\n");
    // The stand-in GitHub keeps its Issues in the folder.
    writeFileSync(join(h.project, ".gitignore"), "build/\n.fake-github.json*\n");
    git("add", ".");
    git("commit", "-q", "-m", "Start");
  }

  /** Everything Save to a branch must leave as it was. */
  const untouched = () => ({
    status: git("status", "--porcelain=v1", "--untracked-files=all"),
    index: git("ls-files", "--stage"),
    head: git("rev-parse", "HEAD"),
    branch: git("symbolic-ref", "HEAD"),
    notes: readFileSync(join(here, "notes.md"), "utf8"),
  });

  test("the branch holds tracked and untracked changes; status, index and HEAD stay", async () => {
    checkout();
    const { idea } = await grilling();
    // The Idea's work is in its own worktree (ticket 655), with the checkout's .gitignore.
    here = await workOf(idea.id);
    expect(here).not.toBe(h.project);
    writeFileSync(join(here, "notes.md"), "first\nsecond\n");
    git("add", "notes.md"); // staged…
    writeFileSync(join(here, "notes.md"), "first\nsecond\nthird\n"); // …and changed again
    writeFileSync(join(here, "plan.md"), "a new file\n");
    execFileSync("mkdir", ["-p", join(here, "build")]);
    writeFileSync(join(here, "build", "out.js"), "ignored\n");
    await eventually(async () =>
      expect((await h.state()).ideas.find((each) => each.id === idea.id)?.issue).toBe(
        "#41",
      ),
    );
    const before = untouched();

    expect((await recover(idea.id)).changes).toEqual({
      files: [
        { path: "notes.md", status: "modified" },
        { path: "plan.md", status: "new" },
      ],
    });
    const saved = await h.api<{ branch: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/save`,
    );
    expect(saved.status).toBe(200);
    expect(saved.body.branch).toMatch(/^rescue\/41-\d{8}-\d{6}$/);

    expect(untouched()).toEqual(before);
    const { branch } = saved.body;
    expect(git("show", `${branch}:notes.md`)).toBe("first\nsecond\nthird\n");
    expect(git("show", `${branch}:plan.md`)).toBe("a new file\n");
    expect(git("ls-tree", "--name-only", branch)).not.toContain("build");
    expect(git("rev-parse", `${branch}^`)).toBe(before.head);
  });

  test("a clean folder has nothing to save", async () => {
    checkout();
    const { idea } = await grilling();
    expect((await recover(idea.id)).changes).toEqual({ files: [] });
    const refused = await h.api<{ error: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/save`,
    );
    expect(refused.status).toBe(409);
    expect(refused.body.error).toContain("Nothing to save");
    expect(git("branch", "--list", "rescue/*")).toBe("");
  });

  test("a folder that isn't a git checkout says so", async () => {
    const { idea } = await grilling();
    expect((await recover(idea.id)).changes).toEqual({
      error: expect.stringContaining("isn't a git checkout"),
    });
  });
});

describe("Recover saves only what the Workspace folder holds (#152)", () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8", env: gitEnv() });

  function repo(at: string, commit = true): void {
    git(at, "init", "-q", "-b", "main");
    git(at, "config", "user.name", "Test Owner");
    git(at, "config", "user.email", "owner@example.invalid");
    writeFileSync(join(at, ".gitignore"), ".fake-github.json*\n");
    if (!commit) return;
    writeFileSync(join(at, "notes.md"), "first\n");
    git(at, "add", ".");
    git(at, "commit", "-q", "-m", "Start");
  }

  test("a Workspace in a repo's subfolder lists and saves that subfolder's changes only", async () => {
    repo(h.project);
    const app = join(h.project, "app");
    mkdirSync(app);
    writeFileSync(join(app, "main.ts"), "one\n");
    git(h.project, "add", ".");
    git(h.project, "commit", "-q", "-m", "App");
    writeFileSync(join(h.project, "notes.md"), "changed outside\n");
    writeFileSync(join(app, "main.ts"), "two\n");
    const { idea } = await grilling(app);

    expect((await recover(idea.id)).changes).toEqual({
      files: [{ path: "main.ts", status: "modified" }],
    });
    const saved = await h.api<{ branch: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/save`,
    );
    expect(saved.status).toBe(200);
    expect(git(h.project, "show", `${saved.body.branch}:app/main.ts`)).toBe("two\n");
    expect(git(h.project, "show", `${saved.body.branch}:notes.md`)).toBe("first\n");
  });

  test("a deleted file, and a new file deleted again, read as deleted", async () => {
    repo(h.project);
    const { idea } = await grilling();
    const at = await workOf(idea.id);
    rmSync(join(at, "notes.md"));
    writeFileSync(join(at, "draft.md"), "gone soon\n");
    git(at, "add", "draft.md");
    rmSync(join(at, "draft.md"));

    expect((await recover(idea.id)).changes).toEqual({
      files: [
        { path: "draft.md", status: "deleted" },
        { path: "notes.md", status: "deleted" },
      ],
    });
    const saved = await h.api<{ branch: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/save`,
    );
    expect(git(h.project, "ls-tree", "--name-only", saved.body.branch)).not.toContain(
      "notes.md",
    );
  });

  test("a repo with no commit yet still saves, as the branch's first commit", async () => {
    repo(h.project, false);
    const { idea } = await grilling();
    writeFileSync(join(h.project, "plan.md"), "a plan\n");

    const saved = await h.api<{ branch: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/save`,
    );
    expect(saved.status).toBe(200);
    expect(git(h.project, "show", `${saved.body.branch}:plan.md`)).toBe("a plan\n");
    expect(git(h.project, "rev-list", "--count", saved.body.branch).trim()).toBe("1");
  });

  test("a second save in the same second gets its own branch", async () => {
    repo(h.project);
    const { idea } = await grilling();
    writeFileSync(join(await workOf(idea.id), "notes.md"), "second\n");
    await eventually(async () =>
      expect((await h.state()).ideas.find((each) => each.id === idea.id)?.issue).toBe(
        "#41",
      ),
    );
    // Every name a save in the next few seconds could take, already taken.
    const now = Date.now();
    const taken = [0, 1, 2, 3].map(
      (s) =>
        `rescue/41-${new Date(now + s * 1000).toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-")}`,
    );
    for (const name of taken) git(h.project, "branch", name);

    const saved = await h.api<{ branch: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/save`,
    );
    expect(saved.status).toBe(200);
    expect(taken).not.toContain(saved.body.branch);
    expect(saved.body.branch).toMatch(/^rescue\/41-\d{8}-\d{6}-\d+$/);
    expect(git(h.project, "show", `${saved.body.branch}:notes.md`)).toBe("second\n");
  });
});

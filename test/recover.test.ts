import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Idea, RecoverView, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * #152: Recover lists every conversation an Idea had and resumes any of them, and saves the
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
async function grilling(): Promise<{ idea: Idea; sessionId: string }> {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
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

  test("resumes the chosen conversation in a new Session at the Idea's Stage", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500);
    await h.api("DELETE", `/api/sessions/${sessionId}`);

    const resumed = await h.api<{ sessionId: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/resume`,
      { conversationId: first.conversation },
    );
    expect(resumed.status).toBe(200);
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

  test("won't resume a conversation a running Session is in", async () => {
    const { idea, sessionId } = await grilling();
    await say(sessionId, "first thoughts");
    const first = await reported(sessionId);
    await pause(500);
    const refused = await h.api<{ error: string }>(
      "POST",
      `/api/ideas/${idea.id}/recover/resume`,
      { conversationId: first.conversation },
    );
    expect(refused.status).toBe(409);
    expect(refused.body.error).toContain("running");
  });

  test("won't resume a conversation the Idea never had", async () => {
    const { idea } = await grilling();
    const refused = await h.api("POST", `/api/ideas/${idea.id}/recover/resume`, {
      conversationId: "00000000-0000-4000-8000-000000000000",
    });
    expect(refused.status).toBe(404);
  });
});

describe("Recover saves the unsaved work to a branch (#152)", () => {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: h.project, encoding: "utf8" });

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
    notes: readFileSync(join(h.project, "notes.md"), "utf8"),
  });

  test("the branch holds tracked and untracked changes; status, index and HEAD stay", async () => {
    checkout();
    const { idea } = await grilling();
    writeFileSync(join(h.project, "notes.md"), "first\nsecond\n");
    git("add", "notes.md"); // staged…
    writeFileSync(join(h.project, "notes.md"), "first\nsecond\nthird\n"); // …and changed again
    writeFileSync(join(h.project, "plan.md"), "a new file\n");
    execFileSync("mkdir", ["-p", join(h.project, "build")]);
    writeFileSync(join(h.project, "build", "out.js"), "ignored\n");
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

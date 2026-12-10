import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { carryOnCommand, recoveryReport, rescueIdea } from "../scripts/recover-lib.ts";
import { gitEnv } from "../src/server/git-env.ts";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * #153: `k-factory recover` works with the server down. It reads the database and prints, per
 * Idea, the commands that carry on in each of its conversations and that save its folder's
 * unsaved work to a rescue branch.
 */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

const dataDir = () => join(h.root, "data");

async function stageId(name: string): Promise<string> {
  const stage = (await h.state()).stages.find((s) => s.name === name);
  if (!stage) throw new Error(`no Stage ${name}`);
  return stage.id;
}

/** An Idea in a Workspace on `folder`, moved to Grill, with the conversation its Session reported. */
async function grilled(folder: string, title: string) {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder })).body;
  const idea = (await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title }))
    .body;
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
  return { idea, sessionId, conversation: await reported(sessionId) };
}

async function reported(sessionId: string, other = ""): Promise<string> {
  const conversation = await eventually(async () => {
    const seen = await h.tmux.reported(sessionId);
    expect(seen?.conversation).toMatch(/^[0-9a-f-]{36}$/);
    expect(seen?.conversation).not.toBe(other);
    return seen?.conversation as string;
  });
  await pause(500); // k-factory's poll keeps what was reported
  return conversation;
}

describe("k-factory recover, with the server down (#153)", () => {
  test("prints each Idea's conversations newest first, each a command to paste", async () => {
    const folder = join(h.root, "projects", "Owner's app");
    mkdirSync(folder, { recursive: true });
    const sync = await grilled(folder, "Faster sync");
    await h.send(sync.sessionId, "/clear");
    const later = await reported(sync.sessionId, sync.conversation);
    await h.server.stop();

    const report = recoveryReport(dataDir());
    const quoted = `'${join(h.root, "projects")}/Owner'\\''s app'`;
    // Grill's defaults: opus, high effort, advisor off.
    const launch = "--model opus --effort high";
    const advisorOff = "CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1";
    const first = `cd ${quoted} && ${advisorOff} claude --resume ${sync.conversation} ${launch}`;
    const second = `cd ${quoted} && ${advisorOff} claude --resume ${later} ${launch}`;
    expect(report).toContain("Faster sync");
    expect(report).toContain(first);
    expect(report).toContain(second);
    expect(report.indexOf(second)).toBeLessThan(report.indexOf(first));
    expect(report).toContain(`k-factory recover save ${sync.idea.id}`);
  });

  test("lists every Idea with a conversation, and only those", async () => {
    const one = await grilled(h.project, "Faster sync");
    const ws = (await h.state()).workspaces[0] as Workspace;
    await h.api("POST", `/api/workspaces/${ws.id}/ideas`, { title: "Never started" });
    await h.server.stop();

    const report = recoveryReport(dataDir());
    expect(report).toContain("Faster sync");
    expect(report).toContain(one.conversation);
    expect(report).not.toContain("Never started");
  });

  test("prints the save command as the clone's own, ready to paste anywhere", async () => {
    const { idea } = await grilled(h.project, "Faster sync");
    await h.server.stop();
    const report = recoveryReport(dataDir(), "'/opt/k f/scripts/k-factory'");
    expect(report).toContain(`'/opt/k f/scripts/k-factory' recover save ${idea.id}`);
  });

  test("a Session with its advisor off carries on with it off", () => {
    const command = carryOnCommand("/w", {
      conversationId: "c0ffee00-0000-4000-8000-000000000000",
      sessionId: "s",
      stage: "Build",
      seenAt: 0,
      transcript: "",
      launch: { model: "sonnet", effort: "high", advisor: "off" },
    });
    expect(command).toBe(
      "cd '/w' && CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1 claude --resume c0ffee00-0000-4000-8000-000000000000 --model sonnet --effort high",
    );
  });

  test("says so when there is no k-factory data", () => {
    const report = recoveryReport(join(h.root, "nowhere"));
    expect(report).toContain("No k-factory data");
  });
});

describe("k-factory recover save, with the server down (#153)", () => {
  test("saves the Idea's folder's unsaved work to a rescue branch", async () => {
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: h.project, encoding: "utf8", env: gitEnv() });
    git("init", "-q", "-b", "main");
    git("config", "user.name", "Test Owner");
    git("config", "user.email", "owner@example.invalid");
    writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
    writeFileSync(join(h.project, "notes.md"), "first\n");
    git("add", ".");
    git("commit", "-q", "-m", "Start");
    const { idea } = await grilled(h.project, "Faster sync");
    writeFileSync(join(h.project, "notes.md"), "second\n");
    await h.server.stop();

    const branch = await rescueIdea(dataDir(), idea.id);
    expect(branch).toMatch(/^rescue\//);
    expect(git("show", `${branch}:notes.md`)).toBe("second\n");
    expect(git("status", "--porcelain")).toContain("notes.md");
  });
});

/**
 * Ticket 578: the Claude Code hooks that feed the Builders view, run from the repo. They go into
 * `~/.claude/settings.json` beside anything else there and come off again without touching it,
 * and each hook call records what the box's builder is doing, never blocking a tool.
 */
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { load } from "../scripts/roadmap/files.ts";
import {
  hookCommand,
  issueFrom,
  recordHook,
  type Settings,
  stageFrom,
  withHooks,
  withoutHooks,
} from "../scripts/roadmap/hooks.ts";

const COMMAND = hookCommand("/opt/node/bin/node", "/Users/owner/k factory");

describe("installing the hooks", () => {
  const theirs: Settings = {
    model: "opus",
    hooks: {
      PostToolUse: [
        { matcher: "Edit", hooks: [{ type: "command", command: "format-it" }] },
      ],
    },
  };

  test("the command runs the repo's script with its own Node, quoted, and never fails a tool", () => {
    expect(COMMAND).toBe(
      "'/opt/node/bin/node' '/Users/owner/k factory/scripts/roadmap/cli.ts' hook >/dev/null 2>&1 || true",
    );
  });

  test("adds the five events beside what is already there, and doing it twice changes nothing", () => {
    const once = withHooks(theirs, COMMAND);
    expect(Object.keys(once.hooks ?? {}).sort()).toEqual([
      "PostToolUse",
      "PreToolUse",
      "SessionStart",
      "SubagentStart",
      "SubagentStop",
    ]);
    expect(once.model).toBe("opus");
    expect(once.hooks?.PostToolUse).toEqual([
      { matcher: "Edit", hooks: [{ type: "command", command: "format-it" }] },
      { matcher: "*", hooks: [{ type: "command", command: COMMAND, timeout: 5 }] },
    ]);
    expect(once.hooks?.PreToolUse).toEqual([
      {
        matcher: "Task|Agent",
        hooks: [{ type: "command", command: COMMAND, timeout: 5 }],
      },
    ]);
    expect(withHooks(once, COMMAND)).toEqual(once);
  });

  test("replaces the shared folder's kfhook.py hooks, so the box doesn't report twice", () => {
    const old: Settings = {
      hooks: {
        SessionStart: [
          {
            hooks: [
              {
                type: "command",
                command: "python3 -I /x/kfhook.py hook >/dev/null 2>&1 || true",
              },
            ],
          },
        ],
      },
    };
    expect(withHooks(old, COMMAND).hooks?.SessionStart).toEqual([
      { hooks: [{ type: "command", command: COMMAND, timeout: 5 }] },
    ]);
  });

  test("taking them off leaves the settings as they were", () => {
    expect(withoutHooks(withHooks(theirs, COMMAND))).toEqual(theirs);
    expect(withoutHooks(withHooks({}, COMMAND))).toEqual({});
  });
});

describe("reading what a builder does", () => {
  test("an issue number and a stage from a subagent's description", () => {
    expect(issueFrom("Implement #576 roadmap")).toBe(576);
    expect(issueFrom("work on ticket 42")).toBe(42);
    expect(issueFrom("nothing here")).toBeNull();
    expect(stageFrom("Review the diff")).toBe("review");
    expect(stageFrom("Fix the red CI")).toBe("fix-ci");
    expect(stageFrom("Look around")).toBe("implement");
  });
});

describe("a hook call", () => {
  let dir: string;
  let marks: string;
  const NOW = Date.parse("2026-12-14T06:00:00Z");
  const ctx = () => ({ dir, box: "main", now: NOW, marks });
  const hooks = () =>
    load<{ agents: Record<string, Record<string, unknown>>; at?: string }>(
      join(dir, "state", "main", ".auto", "hooks.json"),
      { agents: {} },
    );

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "kf-hooks-data-"));
    marks = mkdtempSync(join(tmpdir(), "kf-hooks-marks-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    rmSync(marks, { recursive: true, force: true });
  });

  test("a subagent launched in the foreground is recorded, then done when it returns", () => {
    const input = { description: "Review #577 page", prompt: "Read the diff" };
    const pre = recordHook(
      {
        hook_event_name: "PreToolUse",
        tool_name: "Agent",
        tool_use_id: "tu1",
        tool_input: input,
      },
      ctx(),
    );
    expect(pre.urgent).toBe(true);
    expect(hooks().agents.tu1).toMatchObject({
      agent: "sub-review-577-page",
      box: "main",
      issue: 577,
      stage: "review",
      source: "hook",
      started: "2026-12-14T06:00:00Z",
    });
    recordHook(
      {
        hook_event_name: "PostToolUse",
        tool_name: "Agent",
        tool_use_id: "tu1",
        tool_input: input,
      },
      ctx(),
    );
    expect(hooks().agents.tu1).toMatchObject({ stage: "done" });
  });

  test("a background subagent is followed by its id until it stops", () => {
    const input = { description: "Implement #578", run_in_background: true };
    recordHook(
      {
        hook_event_name: "PostToolUse",
        tool_name: "Agent",
        tool_use_id: "tu2",
        tool_input: input,
        tool_response: { agentId: "agent_abc123" },
      },
      ctx(),
    );
    expect(hooks().agents.tu2).toMatchObject({
      stage: "implement",
      agentId: "agent_abc123",
    });
    const stop = recordHook(
      { hook_event_name: "SubagentStop", agent_id: "agent_abc123" },
      ctx(),
    );
    expect(stop.urgent).toBe(true);
    expect(hooks().agents.tu2).toMatchObject({ stage: "done" });
  });

  test("a push or a pull request call asks for a scan at once; an ordinary call doesn't", () => {
    const bash = (command: string) =>
      recordHook(
        { hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command } },
        ctx(),
      ).urgent;
    expect(bash("git push -u origin ticket-1")).toBe(true);
    expect(bash("gh api -X PUT repos/o/r/pulls/5/merge")).toBe(true);
    expect(bash("ls -la")).toBe(false);
  });

  test("every call marks the session busy, and the worktree it works in as touched", () => {
    const worktree = "/home/owner/wt/t578";
    mkdirSync(join(dir, "state", "main", ".auto"), { recursive: true });
    writeFileSync(
      join(dir, "state", "main", ".auto", "scan.json"),
      JSON.stringify({ agents: { t578: { worktree } } }),
    );
    recordHook(
      {
        hook_event_name: "PostToolUse",
        tool_name: "Read",
        cwd: "/elsewhere",
        tool_input: { file_path: `${worktree}/a.ts` },
      },
      ctx(),
    );
    expect(statSync(join(marks, "kf-session")).isFile()).toBe(true);
    const touched = join(marks, "kf-touch-t578");
    expect(statSync(touched).isFile()).toBe(true);
    utimesSync(touched, 0, 0);
    recordHook(
      { hook_event_name: "PostToolUse", tool_name: "Read", cwd: "/elsewhere" },
      ctx(),
    );
    expect(statSync(touched).mtimeMs).toBe(0);
  });

  test("an event it can't read is ignored", () => {
    expect(recordHook({}, ctx()).urgent).toBe(false);
  });
});

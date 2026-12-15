import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  BUILD_SKILLS,
  CLAUDE_CODE_INPUTS,
  CLAUDE_CODE_VERSION,
  PLUGIN_SKILLS,
} from "../src/server/claude-code.ts";
import { claudeCommand } from "../src/server/claude-launch.ts";
import { gitEnv } from "../src/server/git-env.ts";
import { SETUP_SKILL, skillsSetup } from "../src/server/skills-setup.ts";
import { DEFAULT_STAGES } from "../src/shared/pipeline.ts";

/**
 * Ticket 411 (spec 410, ADR 0053): one list names every Claude Code input k-factory relies on,
 * beside the pinned version CI checks it against. These tests keep the list in step with what a
 * launch really passes, and the stand-in `claude` in step with the list.
 */

const sorted = (values: Iterable<string>) => [...new Set(values)].sort();

/**
 * A launch with every Launch option set, resuming, with the Owner's own status line, in an
 * Idea's worktree (ticket 655).
 */
function fullLaunch() {
  return claudeCommand(
    "/usr/bin/claude",
    { conversationId: "00000000-0000-4000-8000-000000000001", resume: true },
    { model: "opus", effort: "high", advisor: "sonnet" },
    "kf-ready",
    { command: "printf owner" },
    "idea-41-dark-mode",
  );
}

/** What that launch hands Claude Code: its flags, its `--settings` and its launcher script. */
function launched() {
  const { args } = fullLaunch();
  const script = args[1] ?? "";
  const flags = args.slice(args.indexOf("/usr/bin/claude") + 1);
  const settings = JSON.parse(flags[flags.indexOf("--settings") + 1] ?? "{}") as {
    hooks: Record<string, { matcher?: string }[]>;
  };
  return { script, flags, settings };
}

test("the pinned version is one exact Claude Code release", () => {
  expect(CLAUDE_CODE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
});

test("the list names exactly the flags a launch passes", () => {
  const { script, flags } = launched();
  const inScript = [...script.matchAll(/run_claude (--[a-z-]+)/g)].map((m) => m[1] ?? "");
  expect(sorted([...flags.filter((arg) => arg.startsWith("--")), ...inScript])).toEqual(
    sorted(CLAUDE_CODE_INPUTS.flags),
  );
  expect(sorted(CLAUDE_CODE_INPUTS.flags)).toEqual([
    "--advisor",
    "--effort",
    "--model",
    "--resume",
    "--session-id",
    "--settings",
    "--worktree",
  ]);
});

test("the list names exactly the settings keys, hook events and matchers a launch passes", () => {
  const { settings } = launched();
  expect(sorted(Object.keys(settings))).toEqual(sorted(CLAUDE_CODE_INPUTS.settings));
  expect(sorted(Object.keys(settings.hooks))).toEqual(
    sorted(CLAUDE_CODE_INPUTS.hookEvents),
  );
  const matchers = Object.values(settings.hooks).flatMap((groups) =>
    groups.flatMap((group) => group.matcher?.split("|") ?? []),
  );
  expect(sorted(matchers)).toEqual(sorted(CLAUDE_CODE_INPUTS.hookMatchers));
  // ADR 0020's events, ADR 0006's ready hook, ADR 0027's focus view, ADR 0037's status line.
  expect(CLAUDE_CODE_INPUTS.hookEvents).toEqual(
    expect.arrayContaining([
      "PermissionRequest",
      "Elicitation",
      "StopFailure",
      "SessionStart",
    ]),
  );
  expect(CLAUDE_CODE_INPUTS.settings).toEqual(
    expect.arrayContaining(["viewMode", "statusLine"]),
  );
});

test("the list names exactly the variables the launcher sets for Claude Code", () => {
  const { script } = launched();
  const exported = [...script.matchAll(/export (CLAUDE_CODE_\w+)=/g)].map(
    (m) => m[1] ?? "",
  );
  expect(sorted(exported)).toEqual(sorted(CLAUDE_CODE_INPUTS.environment));
});

test("the list names exactly the skills the default Stage prompts type", () => {
  const typed = DEFAULT_STAGES.flatMap((stage) =>
    [stage.prompt, stage.returnPrompt ?? ""].flatMap(
      (prompt) => prompt.match(/^\/([a-z][a-z-]*)/)?.[1] ?? [],
    ),
  );
  expect(sorted(typed)).toEqual(sorted(CLAUDE_CODE_INPUTS.skills));
  expect(CLAUDE_CODE_INPUTS.skills).toContain("grill-with-docs");
});

test("the build's own skills are exactly those its agent docs name (ticket 528)", () => {
  const docs = [
    "AGENTS.md",
    "CLAUDE.md",
    ...readdirSync("docs/agents").map((file) => join("docs/agents", file)),
  ];
  const named = docs.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/`\/([a-z]+(?:-[a-z]+)*)`/g)].map(
      (m) => m[1] ?? "",
    ),
  );
  expect(sorted([...new Set(named)])).toEqual(sorted(BUILD_SKILLS));
  expect(BUILD_SKILLS).toContain("tdd");
});

test("the pinned check looks in the plugin for every skill a Stage, the build or Skills setup uses (ticket 528)", () => {
  expect(sorted(PLUGIN_SKILLS)).toEqual(
    sorted([...new Set([...CLAUDE_CODE_INPUTS.skills, ...BUILD_SKILLS, SETUP_SKILL])]),
  );
});

test("k-factory's own Workspace reads as set up for the skills (ticket 528)", () => {
  expect(skillsSetup(resolve("."), false, false)).toBe("done");
});

// --- the stand-in keeps to the list ---

let log: string;

beforeEach(() => {
  log = mkdtempSync(join(tmpdir(), "kf-claude-code-"));
});

afterEach(() => {
  rmSync(log, { recursive: true, force: true });
});

/**
 * Starts the stand-in with `args` and no terminal, in `cwd` (the log folder unless given) with
 * `env` added; resolves with its exit code and stderr.
 */
function standIn(
  args: string[],
  { cwd = log, env = {} }: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<{ code: number | null; stderr: string }> {
  return new Promise((done, failed) => {
    const child = spawn(
      process.execPath,
      [resolve("test/fixtures/fake-claude.mjs"), ...args],
      {
        cwd,
        env: { ...process.env, KF_TEST_LOG: log, ...env },
        stdio: ["ignore", "ignore", "pipe"],
      },
    );
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", failed);
    child.on("exit", (code) => done({ code, stderr }));
  });
}

test("the stand-in turns away a flag outside the list as Claude Code does", async () => {
  const run = await standIn(["--kf-no-such-flag", "x"]);
  expect(run.code).toBe(1);
  expect(run.stderr).toContain("error: unknown option '--kf-no-such-flag'");
});

test("the stand-in takes every listed flag", async () => {
  const values: Record<string, string> = {
    "--model": "opus",
    "--effort": "high",
    "--advisor": "opus",
    "--session-id": "00000000-0000-4000-8000-000000000002",
    "--settings": "{}",
    "--worktree": "idea-41-dark-mode",
  };
  for (const flag of CLAUDE_CODE_INPUTS.flags.filter((each) => each !== "--resume")) {
    const run = await standIn([flag, values[flag] ?? ""]);
    // With no terminal it fails later, on raw keys, but never on its flags.
    expect(run.stderr, flag).not.toContain("unknown option");
  }
  // `--resume` of a conversation never saved fails as Claude Code's does, not on the flag.
  const resume = await standIn(["--resume", "00000000-0000-4000-8000-000000000003"]);
  expect(resume.stderr).toContain("No conversation found");
});

test("the stand-in's worktree goes into the repo it runs in, whatever GIT_DIR says (ticket 655)", async () => {
  // A git hook runs the tests with GIT_DIR set to k-factory's own repo; the stand-in's git
  // must still work in the Workspace it was started in, as the server's own git does.
  const repo = (name: string) => {
    const at = join(log, name);
    execFileSync("git", ["init", "-q", at], { env: gitEnv() });
    execFileSync("git", ["commit", "-q", "--allow-empty", "-m", "first"], {
      cwd: at,
      env: gitEnv({
        GIT_AUTHOR_NAME: "t",
        GIT_AUTHOR_EMAIL: "t@example.com",
        GIT_COMMITTER_NAME: "t",
        GIT_COMMITTER_EMAIL: "t@example.com",
      }),
    });
    return at;
  };
  const workspace = repo("workspace");
  const other = repo("other");
  await standIn(["--worktree", "idea-41-dark-mode"], {
    cwd: workspace,
    env: { GIT_DIR: join(other, ".git"), GIT_WORK_TREE: other },
  });
  const worktree = join(workspace, ".claude", "worktrees", "idea-41-dark-mode");
  expect(existsSync(worktree)).toBe(true);
  expect(existsSync(join(other, ".claude"))).toBe(false);
});

test("the stand-in fires only the hook events the list names", () => {
  const source = readFileSync(resolve("test/fixtures/fake-claude.mjs"), "utf8");
  const fired = [...source.matchAll(/runHooks\("(\w+)"/g)].map((m) => m[1] ?? "");
  expect(fired.length).toBeGreaterThan(0);
  for (const event of fired) expect(CLAUDE_CODE_INPUTS.hookEvents).toContain(event);
  expect(source).toContain("CLAUDE_CODE_INPUTS");
});

test("the list names exactly the variables Claude Code sets that a launch's hooks read (#527)", () => {
  const { flags } = launched();
  const commands = flags[flags.indexOf("--settings") + 1] ?? "";
  const read = new Set(
    [...commands.matchAll(/\$\{?(CLAUDE_\w+)/g)].map((m) => m[1] ?? ""),
  );
  expect(sorted([...read])).toEqual(sorted(CLAUDE_CODE_INPUTS.hookVariables));
});

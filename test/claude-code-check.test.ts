import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import {
  findNames,
  flagProbes,
  MADE_UP,
  refusal,
  report,
  skillsIn,
} from "../scripts/claude-code-check-lib.ts";
import { CLAUDE_CODE_INPUTS, versionOf } from "../src/server/claude-code.ts";

/**
 * Ticket 412 (spec 410, ADR 0053): CI checks the pinned Claude Code accepts every input on the
 * list, with no account. The real program runs only on GitHub's runner; here the check's rules
 * run on made-up program output and code.
 */

describe("the flag probes", () => {
  const probes = flagProbes();
  const real = probes.filter((probe) => !probe.control);

  test("try every listed flag", () => {
    const flags = new Set(
      real.flatMap((probe) => probe.args.filter((a) => a.startsWith("--"))),
    );
    expect([...flags].sort()).toEqual([...CLAUDE_CODE_INPUTS.flags].sort());
  });

  test("try every value a Stage can give the model, effort and advisor", () => {
    const tried = (flag: string) =>
      real.flatMap((probe) => {
        const at = probe.args.indexOf(flag);
        return at >= 0 ? [probe.args[at + 1]] : [];
      });
    expect(new Set(tried("--model"))).toEqual(
      new Set(["fable", "opus", "sonnet", "haiku"]),
    );
    expect(new Set(tried("--effort"))).toEqual(
      new Set(["low", "medium", "high", "xhigh", "max"]),
    );
    // Advisor off is a variable, not a flag (ADR 0053's list names it).
    expect(new Set(tried("--advisor"))).toEqual(new Set(["fable", "opus", "sonnet"]));
  });

  test("include a whole launch, with the real settings, as k-factory passes it", () => {
    const whole = real.find((probe) => probe.name === "a whole launch");
    expect(whole?.args).toEqual(expect.arrayContaining(["--session-id", "--settings"]));
    const settings = whole?.args[whole.args.indexOf("--settings") + 1] ?? "{}";
    expect(Object.keys(JSON.parse(settings)).sort()).toEqual([
      "hooks",
      "statusLine",
      "viewMode",
    ]);
  });

  test("each start a conversation of their own", () => {
    // Claude Code keeps an id it was given, and turns it away the next time (seen in CI).
    const ids = real.flatMap((probe) => {
      const at = probe.args.findIndex(
        (arg) => arg === "--session-id" || arg === "--resume",
      );
      return at >= 0 ? [probe.args[at + 1]] : [];
    });
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("include a made-up flag, which a real check must see turned away", () => {
    const controls = probes.filter((probe) => probe.control);
    expect(controls).toHaveLength(1);
    expect(controls[0]?.args).toContain(MADE_UP.flag);
  });
});

test("a probe's output shows when Claude Code refused a flag or its value", () => {
  expect(refusal("error: unknown option '--advisor'\n")).toBe(
    "error: unknown option '--advisor'",
  );
  expect(
    refusal(
      "error: option '--effort <level>' argument 'xhigh' is invalid. Allowed choices are low, high.\n",
    ),
  ).toMatch(/^error: option '--effort <level>' argument 'xhigh' is invalid/);
  // Past the flags, a run with no account fails on the account, or on a conversation never
  // saved: the flags were accepted.
  expect(refusal("Invalid API key · Please run /login\n")).toBeNull();
  expect(refusal("No conversation found with session ID: 0000\n")).toBeNull();
  expect(refusal("")).toBeNull();
});

test("a name counts as in the program's code only as a whole word", () => {
  const code = new TextEncoder().encode(
    'a=z.object({viewMode:z.enum(["focus"]),statusLine:x});b=["PermissionRequest","StopFailure"];',
  );
  const found = findNames(code, [
    "viewMode",
    "statusLine",
    "PermissionRequest",
    "Stop",
    MADE_UP.name,
  ]);
  expect([...found].sort()).toEqual(["PermissionRequest", "statusLine", "viewMode"]);
});

test("the skills a plugin holds are read from where their SKILL.md files are", () => {
  expect(
    [
      ...skillsIn("mattpocock-skills@official", [
        "/tmp/kf-check/.claude/plugins/cache/official/mattpocock-skills/1.2.0/skills/grill-with-docs/SKILL.md",
        "/tmp/kf-check/.claude/plugins/cache/official/mattpocock-skills/1.2.0/skills/to-spec/SKILL.md",
        "/tmp/kf-check/.claude/plugins/cache/official/mattpocock-skills/1.2.0/README.md",
        // A plugin may keep its skills in groups, a folder deeper.
        "/tmp/kf-check/.claude/plugins/cache/official/mattpocock-skills/1.2.0/skills/engineering/tdd/SKILL.md",
        "/tmp/kf-check/.claude/plugins/marketplaces/official/plugins/other/commands/SKILL.md",
        // Another plugin's skill, in the marketplace's copy, is not this plugin's (seen in CI).
        "/tmp/kf-check/.claude/plugins/marketplaces/official/plugins/other/skills/wayfinder/SKILL.md",
        "/tmp/kf-check/.claude/plugins/cache/official/other/1.0.0/skills/retro/SKILL.md",
      ]),
    ].sort(),
  ).toEqual(["grill-with-docs", "tdd", "to-spec"]);
});

test("the version is read from `claude --version`", () => {
  expect(versionOf("2.1.332 (Claude Code)\n")).toBe("2.1.332");
  expect(versionOf("command not found")).toBeNull();
});

test("the report passes only when every check did, and names each that didn't", () => {
  const passing = report([{ what: "flag --model opus", ok: true, detail: "accepted" }]);
  expect(passing.passed).toBe(true);
  const failing = report([
    { what: "flag --model opus", ok: true, detail: "accepted" },
    { what: "hook event Elicitation", ok: false, detail: "not in the program's code" },
  ]);
  expect(failing.passed).toBe(false);
  expect(failing.summary).toContain("hook event Elicitation: not in the program's code");
});

test("the check refuses to run anywhere but GitHub Actions, before it installs anything", () => {
  const env = { ...process.env };
  delete env.GITHUB_ACTIONS;
  const run = spawnSync(process.execPath, [resolve("scripts/claude-code-check.ts")], {
    env,
    encoding: "utf8",
  });
  expect(run.status).toBe(2);
  expect(run.stderr).toContain("runs only on GitHub Actions");
  expect(run.stdout).not.toContain("npm");
});

test("CI runs the check by the plan, with no secret, and the gate needs it", () => {
  const workflow = readFileSync(
    resolve(import.meta.dirname, "../.github/workflows/ci.yml"),
    "utf8",
  );
  const job = workflow
    .split(/\n(?= {2}\w)/)
    .find((part) => part.startsWith("  claude-code:"));
  expect(job).toContain("needs: plan");
  expect(job).toContain("if: needs.plan.outputs.claude-code == 'true'");
  expect(job).toContain("scripts/claude-code-check.ts");
  expect(job).not.toContain("secrets.");
  expect(workflow).toMatch(/claude-code: \$\{\{ steps\.plan\.outputs\.claude-code \}\}/);
  expect(workflow).toMatch(/needs: \[[^\]]*\bclaude-code\b[^\]]*\]/);
});

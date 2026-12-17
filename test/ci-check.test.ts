import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ROOT } from "./sources.ts";

/**
 * The Owner, Dec 13: "Make iPhone non-blocking", while WebKit on the runner was flaky. Issue 565
 * makes it blocking again now its flakes are fixed: the `iphone` job (WebKit on an iPhone 14)
 * gates a merge as Chromium on the Pixel 7 and on desktop does.
 */
const workflow = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");

/** The lines of job `name`, from its key to the next job's. */
function job(name: string): string[] {
  const lines = workflow.split("\n");
  const start = lines.indexOf(`  ${name}:`);
  expect(start, `job ${name}`).toBeGreaterThan(-1);
  const end = lines.findIndex(
    (line, at) => at > start && /^ {2}[a-z][\w-]*:$/.test(line),
  );
  return lines.slice(start, end === -1 ? undefined : end);
}

/** The script of the `check` job's one `run: |` step, unindented. */
function checkScript(): string {
  const lines = job("check");
  const at = lines.findIndex((line) => line.trim() === "run: |");
  expect(at).toBeGreaterThan(-1);
  const body: string[] = [];
  for (const line of lines.slice(at + 1)) {
    if (line.trim() !== "" && !line.startsWith("          ")) break;
    body.push(line.slice(10));
  }
  return body.join("\n");
}

function check(env: Record<string, string>) {
  return spawnSync("bash", ["-e", "-c", checkScript()], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", ...env },
  });
}

/** static, unit, e2e, iphone, claude-code, host, linux-install and retros, all passed or skipped. */
const allPass = "success success success success skipped skipped skipped success";

describe("the iPhone run gates a merge again (issue 565)", () => {
  test("no job is let off, the iPhone's included", () => {
    for (const name of [
      "plan",
      "static",
      "unit",
      "e2e",
      "iphone",
      "claude-code",
      "host",
      "linux-install",
      "retros",
      "check",
    ])
      expect(
        job(name).some((line) => line.includes("continue-on-error")),
        name,
      ).toBe(false);
  });

  test("check fails when a job failed, the iPhone's included", () => {
    for (const results of [
      "failure success success success skipped skipped skipped success",
      "success success failure success skipped skipped skipped success",
      "success success success failure skipped skipped skipped success",
      "success success success success cancelled skipped skipped success",
      "success success success success skipped failure skipped success",
      "success success success success skipped skipped failure success",
    ]) {
      const run = check({ PLAN: "success", BLOCKING: results });
      expect(run.status, results).not.toBe(0);
    }
  });

  test("check fails when the plan didn't run", () => {
    expect(check({ PLAN: "failure", BLOCKING: allPass }).status).not.toBe(0);
  });

  test("check passes when everything passed or was skipped", () => {
    expect(check({ PLAN: "success", BLOCKING: allPass }).status).toBe(0);
  });

  test("check's results name every job it needs", () => {
    const text = job("check").join("\n");
    expect(text).toContain(
      "needs: [plan, static, unit, e2e, iphone, claude-code, host, linux-install, retros]",
    );
    for (const name of [
      "static",
      "unit",
      "e2e",
      "iphone",
      "claude-code",
      "host",
      "linux-install",
      "retros",
    ])
      expect(text).toContain(`needs.${name}.result`);
    expect(text).not.toContain("not blocking");
  });
});

/**
 * Ticket 676, the Owner on Dec 15: "Ok can we pivot our GitHub ci to be OS-agnostic? There
 * really shouldn't be any Mac specific dependencies" and "That way we can use the Linux
 * runners". Every job runs on GitHub's Ubuntu runner; what only the Owner's Mac can run
 * (launchd's LaunchAgents) is checked there, by `k-factory status` (docs/setup.md).
 */
describe("CI runs on Linux runners only (ticket 676)", () => {
  test("every job runs on ubuntu-latest", () => {
    const runners = workflow
      .split("\n")
      .filter((line) => line.trim().startsWith("runs-on:"))
      .map((line) => line.trim());
    expect(runners.length).toBeGreaterThan(0);
    expect(new Set(runners)).toEqual(new Set(["runs-on: ubuntu-latest"]));
  });

  test("no job installs with Homebrew or runs a macOS-only script", () => {
    expect(workflow).not.toMatch(/\bbrew\b/);
    expect(workflow).not.toMatch(/macos/i);
  });

  test("the Linux install job turns on lingering for the runner's user and runs install, update and uninstall (ticket 811)", () => {
    const text = job("linux-install").join("\n");
    expect(text).toContain("name: Linux install");
    expect(text).toContain("if: needs.plan.outputs.linux-install == 'true'");
    expect(text).toContain("- run: sudo apt-get install -y tmux");
    expect(text).toContain('- run: sudo loginctl enable-linger "$USER"');
    expect(text).toContain("- run: scripts/ci-linux-install.sh");
  });

  test("the Host job takes tmux from apt and runs the Workspace check", () => {
    const text = job("host").join("\n");
    expect(text).toContain("name: Host");
    expect(text).toContain("- run: sudo apt-get install -y tmux");
    expect(text).toContain("- run: scripts/ci-host.sh");
  });
});

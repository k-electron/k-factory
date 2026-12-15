import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ROOT } from "./sources.ts";

/**
 * The Owner, Dec 13: the iPhone checks should report without blocking. The `iphone` job (WebKit on an iPhone 14) still
 * runs and reports on every pull request, but its failures no longer fail the run or its `check`
 * job, so they don't gate a merge; Chromium on the Pixel 7 and on desktop still does. Issue 565
 * makes it blocking again once its flakes are fixed.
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

const allPass = "success success success skipped skipped success";

describe('the iPhone run reports but doesn\'t gate (the Owner: the iPhone checks should report without blocking)', () => {
  test("the iphone job's failure doesn't fail the workflow run", () => {
    expect(job("iphone")).toContain("    continue-on-error: true");
  });

  test("no other job is let off", () => {
    for (const name of [
      "plan",
      "static",
      "unit",
      "e2e",
      "claude-code",
      "retros",
      "check",
    ])
      expect(
        job(name).some((line) => line.includes("continue-on-error")),
        name,
      ).toBe(false);
  });

  test("check passes when only the iPhone run failed, and says so", () => {
    const run = check({ PLAN: "success", BLOCKING: allPass, IPHONE: "failure" });
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain("iphone (not blocking): failure");
  });

  test("check fails when a blocking job failed", () => {
    for (const results of [
      "failure success success skipped skipped success",
      "success success failure skipped skipped success",
      "success success success cancelled skipped success",
      "success success success skipped failure success",
    ]) {
      const run = check({ PLAN: "success", BLOCKING: results, IPHONE: "success" });
      expect(run.status, results).not.toBe(0);
    }
  });

  test("check fails when the plan didn't run", () => {
    expect(
      check({ PLAN: "failure", BLOCKING: allPass, IPHONE: "success" }).status,
    ).not.toBe(0);
  });

  test("check passes when everything passed or was skipped", () => {
    expect(check({ PLAN: "success", BLOCKING: allPass, IPHONE: "skipped" }).status).toBe(
      0,
    );
  });

  test("check's blocking results name every job it needs but the iPhone's", () => {
    const text = job("check").join("\n");
    expect(text).toContain(
      "needs: [plan, static, unit, e2e, iphone, claude-code, host, retros]",
    );
    for (const name of ["static", "unit", "e2e", "claude-code", "host", "retros"])
      expect(text).toContain(`needs.${name}.result`);
    expect(text).toContain("IPHONE: $" + "{{ needs.iphone.result }}");
  });
});

/**
 * Ticket 608: a hosted job can wait in GitHub's queue and be cancelled with no runner and no
 * step run, which turns a run red whose code passed. Before `check` decides, it names each job
 * GitHub cancelled with no runner, so the red run says it was the queue. It never makes the run
 * pass: the job didn't run.
 */
describe("a job that got no runner is named as such (ticket 608)", () => {
  /** Runs the no-runner report with a stand-in `gh` that prints `answer`, or fails. */
  function report(answer: string | null) {
    const bin = mkdtempSync(join(tmpdir(), "no-runner-"));
    const gh = join(bin, "gh");
    writeFileSync(
      gh,
      answer === null ? "#!/bin/sh\nexit 1\n" : `#!/bin/sh\nprintf '%s' '${answer}'\n`,
    );
    chmodSync(gh, 0o755);
    const run = spawnSync("sh", [join(ROOT, "scripts/ci-no-runner.sh")], {
      encoding: "utf8",
      env: {
        PATH: `${bin}:${process.env.PATH ?? ""}`,
        GITHUB_REPOSITORY: "owner/repo",
        GITHUB_RUN_ID: "1",
        GITHUB_RUN_ATTEMPT: "1",
      },
    });
    rmSync(bin, { recursive: true, force: true });
    return run;
  }

  test("check reads the run's jobs before its verdict, with only the right to read them", () => {
    const lines = job("check");
    const at = lines.findIndex((line) => line.includes("run: scripts/ci-no-runner.sh"));
    const verdict = lines.findIndex((line) => line.trim() === "run: |");
    const checkout = lines.findIndex((line) =>
      line.includes("sparse-checkout: scripts/ci-no-runner.sh"),
    );
    expect(checkout).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(checkout);
    expect(at).toBeLessThan(verdict);
    expect(lines).toContain("    permissions:");
    expect(lines).toContain("      actions: read");
    expect(lines).toContain("      contents: read");
  });

  test("each job GitHub cancelled with no runner gets an error line naming the queue", () => {
    const run = report("Host\n");
    expect(run.status).toBe(0);
    expect(run.stdout).toBe(
      "::error title=Host got no runner::GitHub cancelled Host before any runner took it: GitHub's queue, not the change (ticket 608). Re-run it once.\n",
    );
  });

  test("with no such job it says nothing, and when gh can't read the jobs it says so and goes on", () => {
    const none = report("");
    expect(none.status).toBe(0);
    expect(none.stdout).toBe("");
    const failed = report(null);
    expect(failed.status).toBe(0);
    expect(failed.stdout).toBe("ci-no-runner: couldn't read this run's jobs\n");
  });
});

/**
 * Ticket 676, the Owner on Dec 15: GitHub CI should be made OS-agnostic, with no Mac-specific dependencies at all and so the Linux runners can be used. Every job runs on GitHub's Ubuntu runner; what only the Owner's Mac can run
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

  test("the Host job takes tmux from apt and runs the Workspace check", () => {
    const text = job("host").join("\n");
    expect(text).toContain("name: Host");
    expect(text).toContain("- run: sudo apt-get install -y tmux");
    expect(text).toContain("- run: scripts/ci-host.sh");
  });
});

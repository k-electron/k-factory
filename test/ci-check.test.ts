import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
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

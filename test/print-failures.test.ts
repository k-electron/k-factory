import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { ROOT } from "./sources.ts";

/**
 * Issue 536: a failed browser test's error context (the page as a screen reader reads it when
 * the test failed) goes into the CI job's log, since the run's artifacts can't be read from the
 * build box and a WebKit-only failure is otherwise blind.
 */
const planted: string[] = [];
afterAll(() => {
  for (const root of planted) rmSync(root, { recursive: true, force: true });
});

const run = (dir: string) =>
  spawnSync("sh", [join(ROOT, "scripts/print-failures.sh"), dir], { encoding: "utf8" });

describe("CI's log of failed browser tests", () => {
  test("prints each failure's error context, in a group named by its test", () => {
    const results = mkdtempSync(join(tmpdir(), "test-results-"));
    planted.push(results);
    for (const [name, text] of [
      ["done-phone-Done-is-offered-iphone", '- dialog "Search"'],
      ["compose-phone-Send-pastes-iphone", '- textbox "Message"'],
    ] as const) {
      mkdirSync(join(results, name));
      writeFileSync(
        join(results, name, "error-context.md"),
        `# Page snapshot\n${text}\n`,
      );
    }
    writeFileSync(join(results, ".last-run.json"), "{}");

    const printed = run(results);

    expect(printed.status).toBe(0);
    expect(printed.stdout).toContain("::group::compose-phone-Send-pastes-iphone");
    expect(printed.stdout).toContain('- textbox "Message"');
    expect(printed.stdout).toContain("::group::done-phone-Done-is-offered-iphone");
    expect(printed.stdout).toContain('- dialog "Search"');
    expect(printed.stdout.match(/::endgroup::/g)).toHaveLength(2);
  });

  test("prints nothing, and passes, where no test left results", () => {
    const printed = run(join(tmpdir(), "no-such-test-results"));
    expect(printed.status).toBe(0);
    expect(printed.stdout).toBe("");
  });
});

import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

/**
 * The pre-push hook checks a push locally before it goes (PRINCIPLES.md 6), leaving the browser
 * suite to GitHub CI on the pull request (ticket 310, the Owner: some loosening of the local checks in favor of GitHub CI is acceptable). Since ticket 312 it runs `pnpm check:changed` for each pushed
 * commit: the blast-radius plan of what that commit changes, in a local slot. A push that only
 * deletes branches carries no code, so it runs nothing: deleting a merged branch happens with
 * its merge (the Owner: branch and worktree cleanup should also become a standard task done alongside each change, not later), and it shouldn't wait on the suite.
 */

const ZERO = "0000000000000000000000000000000000000000";
const SHA = "0123456789abcdef0123456789abcdef01234567";
const OTHER = "89abcdef0123456789abcdef0123456789abcdef";

/**
 * Runs a copy of the hook whose env.sh records each pnpm call, and returns the calls and the
 * hook's exit status; with `failing`, every pnpm call fails.
 */
function run(stdin: string, failing = false): { calls: string[]; status: number | null } {
  const dir = mkdtempSync(join(tmpdir(), "pre-push-"));
  mkdirSync(join(dir, ".githooks"));
  mkdirSync(join(dir, "scripts"));
  copyFileSync(".githooks/pre-push", join(dir, ".githooks/pre-push"));
  const calls = join(dir, "calls");
  writeFileSync(calls, "");
  writeFileSync(
    join(dir, "scripts/env.sh"),
    `pnpm() { echo "$*" >> "${calls}"; return ${failing ? 1 : 0}; }\n`,
  );
  const ran = spawnSync(
    "sh",
    [join(dir, ".githooks/pre-push"), "origin", "https://example.invalid/repo"],
    { input: stdin },
  );
  return {
    calls: readFileSync(calls, "utf8").split("\n").filter(Boolean),
    status: ran.status,
  };
}

const push = (stdin: string) => run(stdin).calls;

describe("the pre-push hook", () => {
  test("runs check:changed for the commit a push updates a branch to", () => {
    expect(push(`refs/heads/a ${SHA} refs/heads/a ${ZERO}\n`)).toEqual([
      `check:changed --head ${SHA}`,
    ]);
  });

  test("runs check:changed once for each commit pushed", () => {
    const two = `refs/heads/a ${SHA} refs/heads/a ${ZERO}\nrefs/heads/b ${OTHER} refs/heads/b ${ZERO}\nrefs/heads/c ${SHA} refs/heads/c ${ZERO}\n`;
    expect(push(two)).toEqual([
      `check:changed --head ${SHA}`,
      `check:changed --head ${OTHER}`,
    ]);
  });

  test("stops the push when a check fails", () => {
    const failed = run(`refs/heads/a ${SHA} refs/heads/a ${ZERO}\n`, true);
    expect(failed.calls).toEqual([`check:changed --head ${SHA}`]);
    expect(failed.status).not.toBe(0);
  });

  test("runs nothing for a push that only deletes branches", () => {
    const deletes = `(delete) ${ZERO} refs/heads/a ${SHA}\n(delete) ${ZERO} refs/heads/b ${SHA}\n`;
    expect(push(deletes)).toEqual([]);
  });

  test("runs the local checks when a push both deletes and updates", () => {
    const mixed = `(delete) ${ZERO} refs/heads/a ${SHA}\nrefs/heads/b ${SHA} refs/heads/b ${ZERO}\n`;
    expect(push(mixed)).toEqual([`check:changed --head ${SHA}`]);
  });

  test("checks the checkout's HEAD when git names no refs", () => {
    expect(push("")).toEqual(["check:changed"]);
  });
});

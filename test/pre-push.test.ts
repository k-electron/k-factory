import { execFileSync } from "node:child_process";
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
 * The pre-push hook runs the full local suite before a push (PRINCIPLES.md 6), but a push that
 * only deletes branches carries no code, so it runs nothing: deleting a merged branch happens
 * with its merge (the Owner: branch and worktree cleanup should also become a standard task done alongside each change, not later), and it shouldn't wait on the suite.
 */

const ZERO = "0000000000000000000000000000000000000000";
const SHA = "0123456789abcdef0123456789abcdef01234567";

/** Runs a copy of the hook whose env.sh records each pnpm call, and returns the calls. */
function push(stdin: string): string[] {
  const dir = mkdtempSync(join(tmpdir(), "pre-push-"));
  mkdirSync(join(dir, ".githooks"));
  mkdirSync(join(dir, "scripts"));
  copyFileSync(".githooks/pre-push", join(dir, ".githooks/pre-push"));
  const calls = join(dir, "calls");
  writeFileSync(calls, "");
  writeFileSync(join(dir, "scripts/env.sh"), `pnpm() { echo "$*" >> "${calls}"; }\n`);
  execFileSync(
    "sh",
    [join(dir, ".githooks/pre-push"), "origin", "https://example.invalid/repo"],
    {
      input: stdin,
    },
  );
  return readFileSync(calls, "utf8").split("\n").filter(Boolean);
}

describe("the pre-push hook", () => {
  test("runs the full suite before a push that updates a branch", () => {
    expect(push(`refs/heads/a ${SHA} refs/heads/a ${ZERO}\n`)).toEqual(["check:all"]);
  });

  test("runs nothing for a push that only deletes branches", () => {
    const deletes = `(delete) ${ZERO} refs/heads/a ${SHA}\n(delete) ${ZERO} refs/heads/b ${SHA}\n`;
    expect(push(deletes)).toEqual([]);
  });

  test("runs the full suite when a push both deletes and updates", () => {
    const mixed = `(delete) ${ZERO} refs/heads/a ${SHA}\nrefs/heads/b ${SHA} refs/heads/b ${ZERO}\n`;
    expect(push(mixed)).toEqual(["check:all"]);
  });

  test("runs the full suite when git names no refs", () => {
    expect(push("")).toEqual(["check:all"]);
  });
});

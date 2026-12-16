import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, test } from "vitest";
import { gitEnv } from "../src/server/git-env.ts";

/**
 * Ticket 312 (spec 309, ADR 0051): `pnpm check:changed --head <commit>`, the pre-push check,
 * runs the blast-radius plan for what that commit changes since its merge base with
 * `origin/main`. Each test builds a small repo with the plan's scripts and a stand-in `pnpm`
 * that records what it was asked to run. (Its made-up paths name no file of this repo, so the
 * plan doesn't take this test for a reader of them.)
 */

const SCRIPTS = ["test-plan.ts", "test-plan-lib.ts", "local-slot.ts"];

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "kf-check-changed-"));
  const bin = join(dir, ".stub-bin");
  const calls = join(dir, ".calls");
  mkdirSync(bin);
  mkdirSync(join(dir, ".tmp"));
  writeFileSync(
    join(bin, "pnpm"),
    `#!/bin/sh\necho "$*" >> "${calls}"\n[ "$1" = "\${FAIL_STEP:-}" ] && exit 1\nexit 0\n`,
  );
  chmodSync(join(bin, "pnpm"), 0o755);
  const env = (extra: NodeJS.ProcessEnv = {}) =>
    gitEnv({
      PATH: `${bin}:${process.env.PATH ?? ""}`,
      TMPDIR: join(dir, ".tmp"),
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
      ...extra,
    });
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, env: env(), encoding: "utf8" }).trim();
  const write = (files: Record<string, string>) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
  };
  const commit = (
    files: Record<string, string>,
    message: string,
    removed: string[] = [],
  ) => {
    write(files);
    for (const path of removed) rmSync(join(dir, path));
    git("add", "-A");
    git("commit", "-q", "-m", message);
    return git("rev-parse", "HEAD");
  };

  git("init", "-q", "-b", "main");
  writeFileSync(join(dir, ".gitignore"), ".stub-bin/\n.calls\n.tmp/\n");
  mkdirSync(join(dir, "scripts"));
  for (const script of SCRIPTS)
    copyFileSync(join("scripts", script), join(dir, "scripts", script));
  commit(
    {
      "package.json": `{ "type": "module" }\n`,
      "NOTES.md": "# A repo\n",
      "src/a.ts": "export const a = 1;\n",
      "test/a.test.ts": `import { a } from "../src/a.ts";\n`,
      "e2e/one.spec.ts": "export {};\n",
      "e2e/two.spec.ts": "export {};\n",
    },
    "base",
  );
  git("update-ref", "refs/remotes/origin/main", "HEAD");

  /** Runs the check for `head`; what the stand-in pnpm ran, and the exit status. */
  const check = (head: string, extra: NodeJS.ProcessEnv = {}) => {
    writeFileSync(calls, "");
    const ran = spawnSync(
      process.execPath,
      ["scripts/test-plan.ts", "--run", "--head", head],
      { cwd: dir, env: env(extra), encoding: "utf8" },
    );
    return {
      calls: readFileSync(calls, "utf8").split("\n").filter(Boolean),
      status: ran.status,
      output: ran.stdout + ran.stderr,
    };
  };
  return { git, commit, check };
}

describe("pnpm check:changed (ticket 312)", () => {
  test("a docs-only push runs lint and nothing else", () => {
    const { git, commit, check } = repo();
    git("checkout", "-q", "-b", "work");
    const head = commit({ "NOTES.md": "# A repo, renamed\n" }, "a docs change");
    const result = check(head);
    expect(result.calls).toEqual(["lint"]);
    expect(result.status).toBe(0);
    expect(result.output).toContain("NOTES.md: docs, so lint and the unit tests");
  });

  test("a push of one spec runs lint, typecheck and that spec only", () => {
    const { git, commit, check } = repo();
    git("checkout", "-q", "-b", "work");
    const head = commit(
      { "e2e/one.spec.ts": "export const changed = 1;\n" },
      "a spec change",
    );
    expect(check(head).calls).toEqual([
      "lint",
      "typecheck",
      "test:e2e --pass-with-no-tests e2e/one.spec.ts",
    ]);
  });

  test("the change is the pushed commit's own since its merge base with origin/main", () => {
    const { git, commit, check } = repo();
    git("checkout", "-q", "-b", "work");
    const head = commit({ "NOTES.md": "# Docs on the branch\n" }, "a docs change");
    // main moves on with app code the branch doesn't carry: it isn't the push's change.
    git("checkout", "-q", "main");
    commit({ "src/a.ts": "export const a = 2;\n" }, "app");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    git("checkout", "-q", "work");
    expect(check(head).calls).toEqual(["lint"]);
  });

  test("deleting app code runs everything, as on GitHub (ticket 311)", () => {
    // `vitest related` can't be given a file that is gone, so the tests that imported it would
    // never be picked: the pushed commit's deletions count, as GitHub's do.
    const { git, commit, check } = repo();
    git("checkout", "-q", "-b", "work");
    const head = commit({}, "delete app code", ["src/a.ts"]);
    const result = check(head);
    expect(result.calls).toEqual(["lint", "typecheck", "test"]);
    expect(result.output).toContain("src/a.ts: so everything runs");
  });

  test("a failing step fails the check, and the steps after it don't run", () => {
    const { git, commit, check } = repo();
    git("checkout", "-q", "-b", "work");
    const head = commit(
      { "e2e/one.spec.ts": "export const changed = 1;\n" },
      "a spec change",
    );
    const result = check(head, { FAIL_STEP: "typecheck" });
    expect(result.calls).toEqual(["lint", "typecheck"]);
    expect(result.status).not.toBe(0);
  });

  test("without origin/main the diff can't be read, so every local check runs", () => {
    const { git, commit, check } = repo();
    git("update-ref", "-d", "refs/remotes/origin/main");
    const head = commit({ "NOTES.md": "# Docs\n" }, "a docs change");
    expect(check(head).calls).toEqual(["lint", "typecheck", "test"]);
  });
});

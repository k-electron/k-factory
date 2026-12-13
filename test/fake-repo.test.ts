import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { addIssue, editRepo, REPO_FILE, readRepo } from "./fixtures/fake-repo.ts";

/**
 * Ticket 347: tests read the stand-in GitHub's repo file without its lock while a `gh` call may be
 * writing it. Every writer replaces the file whole, so a reader sees the repo before or after a
 * change, never a file cut short.
 */
let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "kf-fake-repo-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

/** Runs the stand-in gh in the folder, logging nowhere: no harness owns a log here. */
function gh(...args: string[]): Promise<number> {
  const { KF_TEST_LOG: _, ...env } = process.env;
  return new Promise((done, failed) => {
    const child = spawn(
      process.execPath,
      [resolve("test/fixtures/fake-gh.mjs"), ...args],
      {
        cwd: folder,
        env,
        stdio: "ignore",
      },
    );
    child.on("error", failed);
    child.on("exit", (code) => done(code ?? 1));
  });
}

test("reading the repo while gh opens Issues always sees a whole repo", async () => {
  // A big repo makes each write long enough that a reader would land inside one if it could.
  addIssue(folder, { title: "Big", body: "x".repeat(4_000_000) });
  let calls = 20;
  let writing = true;
  const writer = (async () => {
    while (calls-- > 0) {
      expect(
        await gh("api", "repos/{owner}/{repo}/issues", "-f", `title=Idea ${calls}`),
      ).toBe(0);
    }
    writing = false;
  })();
  let reads = 0;
  while (writing) {
    const repo = readRepo(folder);
    expect(repo.issues[0]?.title).toBe("Big");
    reads++;
    await new Promise((done) => setImmediate(done));
  }
  await writer;
  expect(reads).toBeGreaterThan(0);
  expect(readRepo(folder).issues).toHaveLength(21);
}, 60_000);

test("the repo file is the only file a change leaves in the folder", async () => {
  // Tests ignore `.fake-github.json*` in a project's git status, so nothing else may stay behind.
  editRepo(folder, (repo) => {
    repo.nextNumber = 50;
  });
  expect(await gh("api", "repos/{owner}/{repo}/issues", "-f", "title=Search")).toBe(0);
  expect(readdirSync(folder)).toEqual([REPO_FILE]);
  expect(readRepo(folder).issues).toMatchObject([{ number: 50, title: "Search" }]);
});

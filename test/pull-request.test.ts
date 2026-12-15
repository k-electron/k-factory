import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { addPull, editPull } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * Ticket 456 (#179, Storyboard 5): each sync reads the pull request that closes an Idea's Issue,
 * with its state and head branch, so the Idea's sheet can show its branch and PR.
 */
let h: Harness;
let ws: Workspace;
beforeEach(async () => {
  h = await startHarness();
  ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project })).body;
});
afterEach(async () => {
  await h.close();
});

const sync = () => h.api("POST", `/api/workspaces/${ws.id}/sync`);

/** An Idea whose Issue, #41, has opened. */
async function added(): Promise<string> {
  const { body } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title: "Export to CSV",
  });
  await eventually(async () => expect((await ideaOf(body.id))?.issue).toBe("#41"));
  return body.id;
}

async function ideaOf(id: string): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.id === id);
}

test("an Idea whose Issue no pull request closes has none", async () => {
  const id = await added();
  addPull(h.project, { title: "Tidy the docs", branch: "tidy", body: "See #41." });
  await sync();
  expect((await ideaOf(id))?.pullRequest).toBeNull();
});

test("the pull request that closes an Idea's Issue shows with its branch and state", async () => {
  const id = await added();
  const pr = addPull(h.project, {
    title: "Export to CSV",
    branch: "export/csv",
    body: "Adds the export.\n\nCloses #41",
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest).toEqual({
    number: pr,
    url: `https://github.com/example/project/pull/${pr}`,
    state: "open",
    branch: "export/csv",
    branchUrl: "https://github.com/example/project/tree/export/csv",
    checks: null,
  });

  editPull(h.project, pr, (each) => {
    each.state = "closed";
    each.merged = true;
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest?.state).toBe("merged");
});

test("an open pull request that closes the Issue comes before one closed unmerged", async () => {
  const id = await added();
  addPull(h.project, {
    title: "First try",
    branch: "first-try",
    body: "Fixes #41",
    state: "closed",
  });
  const second = addPull(h.project, {
    title: "Second try",
    branch: "second-try",
    body: "resolves #41",
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest).toMatchObject({
    number: second,
    state: "open",
  });
});

/** A check run on a pull request's head commit, as GitHub's check runs list one. */
const run = (status: string, conclusion: string | null = null) => ({
  name: "check",
  status,
  conclusion,
});

test("each sync keeps a roll-up of the checks on the pull request's head commit", async () => {
  // Ticket 657: passing, failing with the count, running, or none.
  const id = await added();
  const pr = addPull(h.project, {
    title: "Export to CSV",
    branch: "export/csv",
    body: "Closes #41",
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest?.checks).toBeNull();

  editPull(h.project, pr, (each) => {
    each.checks = [run("completed", "success"), run("completed", "skipped")];
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest?.checks).toEqual({
    state: "passing",
    failing: 0,
  });

  editPull(h.project, pr, (each) => {
    each.checks = [run("completed", "success"), run("in_progress"), run("queued")];
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest?.checks).toEqual({
    state: "running",
    failing: 0,
  });

  // A failure shows at once, even while other checks still run.
  editPull(h.project, pr, (each) => {
    each.checks = [
      run("completed", "failure"),
      run("completed", "timed_out"),
      run("in_progress"),
      run("completed", "success"),
    ];
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest?.checks).toEqual({
    state: "failing",
    failing: 2,
  });
});

test("a failed read of the checks leaves the last roll-up", async () => {
  const id = await added();
  const pr = addPull(h.project, {
    title: "Export to CSV",
    branch: "export/csv",
    body: "Closes #41",
    checks: [run("completed", "success")],
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest?.checks).toEqual({
    state: "passing",
    failing: 0,
  });

  writeFileSync(join(h.project, "gh-fail-path"), "check-runs");
  editPull(h.project, pr, (each) => {
    each.checks = [run("completed", "failure")];
  });
  await sync();
  expect((await ideaOf(id))?.pullRequest?.checks).toEqual({
    state: "passing",
    failing: 0,
  });
});

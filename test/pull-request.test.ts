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

import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { AppState, Idea, Workspace } from "../src/shared/api.ts";
import { editIssue, readRepo } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * #91, second part: the Owner adds a decision to an Idea on the board. It runs on Decide,
 * Prototype or Research, and its Issue opens labelled for its kind, as a sub-issue of the
 * parent's Issue, so wayfinder and the next sync see it as `/wayfinder` would have filed it.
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

async function ideaOf(id: string): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.id === id);
}

/** An Idea whose Issue, #41, has opened. */
async function parent(): Promise<string> {
  const { body } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title: "Search",
  });
  await eventually(async () => expect((await ideaOf(body.id))?.issue).toBe("#41"));
  return body.id;
}

function flow(state: AppState, name: string) {
  const found = state.flows.find((each) => each.name === name);
  if (!found) throw new Error(`No ${name} Flow`);
  return found;
}

function issue(number: number) {
  return readRepo(h.project).issues.find((each) => each.number === number);
}

test("a decision added on the board starts its Flow, under its parent", async () => {
  const id = await parent();
  const decide = flow(await h.state(), "Decide");
  const { status, body } = await h.api<Idea>("POST", `/api/ideas/${id}/children`, {
    title: "Which index?",
    flowId: decide.id,
  });
  expect(status).toBe(201);
  expect(body).toMatchObject({
    title: "Which index?",
    parentId: id,
    flowId: decide.id,
    stageId: decide.stageIds[0],
  });
  expect((await ideaOf(id))?.children).toEqual({ done: 0, total: 1 });
});

test.each([
  ["Decide", "wayfinder:grilling"],
  ["Prototype", "wayfinder:prototype"],
  ["Research", "wayfinder:research"],
])(
  "a decision on %s opens its Issue labelled %s, as a sub-issue of the parent's",
  async (name, label) => {
    const id = await parent();
    const { body } = await h.api<Idea>("POST", `/api/ideas/${id}/children`, {
      title: "Which index?",
      flowId: flow(await h.state(), name).id,
    });
    await eventually(async () => expect((await ideaOf(body.id))?.issue).toBe("#42"));
    await eventually(() =>
      expect(issue(42)?.labels).toEqual(expect.arrayContaining(["idea", label])),
    );
    expect(issue(41)?.subIssues).toEqual([42]);

    await sync();
    expect(await ideaOf(body.id)).toMatchObject({ parentId: id, flowId: body.flowId });
    expect((await ideaOf(id))?.children).toEqual({ done: 0, total: 1 });
    expect((await h.state()).ideas).toHaveLength(2);
  },
);

test("a decision needs a title and runs only on Decide, Prototype or Research", async () => {
  const id = await parent();
  const state = await h.state();
  const add = (body: object) => h.api("POST", `/api/ideas/${id}/children`, body);
  expect((await add({ title: " ", flowId: flow(state, "Decide").id })).status).toBe(400);
  expect(
    (await add({ title: "Which index?", flowId: flow(state, "Grill").id })).status,
  ).toBe(400);
  expect((await add({ title: "Which index?" })).status).toBe(400);
});

test("an Idea without an Issue can't take a decision yet", async () => {
  writeFileSync(join(h.project, "no-github"), "");
  const { body: draft } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title: "Draft",
  });
  await eventually(async () => expect((await ideaOf(draft.id))?.issueError).not.toBe(""));
  const { status, body } = await h.api<{ error: string }>(
    "POST",
    `/api/ideas/${draft.id}/children`,
    {
      title: "Which index?",
      flowId: flow(await h.state(), "Decide").id,
    },
  );
  expect(status).toBe(409);
  expect(body.error).toContain("Draft has no Issue");
});

test("a decision that can't go under its parent's Issue says so, and goes under on a later sync", async () => {
  const id = await parent();
  writeFileSync(join(h.project, "gh-fail-path"), "POST issues/41/sub_issues");
  const { body } = await h.api<Idea>("POST", `/api/ideas/${id}/children`, {
    title: "Which index?",
    flowId: flow(await h.state(), "Decide").id,
  });
  await eventually(async () =>
    expect((await ideaOf(body.id))?.linkError).toContain("#41"),
  );
  await sync();
  expect(await ideaOf(body.id)).toMatchObject({
    issue: "#42",
    parentId: id,
    linkError: expect.stringContaining("#41"),
  });

  rmSync(join(h.project, "gh-fail-path"));
  await sync();
  expect(issue(41)?.subIssues).toEqual([42]);
  expect(await ideaOf(body.id)).toMatchObject({ parentId: id, linkError: "" });
  expect((await ideaOf(id))?.children).toEqual({ done: 0, total: 1 });
});

test("a sync before a decision's Issue is under its parent keeps the parent's count", async () => {
  const id = await parent();
  writeFileSync(join(h.project, "gh-fail-path"), "POST issues/41/sub_issues");
  const { body } = await h.api<Idea>("POST", `/api/ideas/${id}/children`, {
    title: "Which index?",
    flowId: flow(await h.state(), "Decide").id,
  });
  await eventually(async () =>
    expect((await ideaOf(body.id))?.linkError).toContain("#41"),
  );
  // GitHub lists no children under #41 yet, but the board knows of one on its way there.
  await sync();
  expect((await ideaOf(id))?.children).toEqual({ done: 0, total: 1 });
});

test("a sync while a decision's Issue can't open still counts it, done or not", async () => {
  const id = await parent();
  writeFileSync(join(h.project, "gh-fail-path"), "POST issues");
  const { body } = await h.api<Idea>("POST", `/api/ideas/${id}/children`, {
    title: "Which index?",
    flowId: flow(await h.state(), "Decide").id,
  });
  await eventually(async () => expect((await ideaOf(body.id))?.issueError).not.toBe(""));
  await sync();
  expect((await ideaOf(id))?.children).toEqual({ done: 0, total: 1 });

  const done = await h.api("POST", `/api/ideas/${body.id}/finish`);
  expect(done.status).toBe(200);
  await sync();
  expect((await ideaOf(id))?.children).toEqual({ done: 1, total: 1 });
});

test("a Done Idea can't take a decision", async () => {
  const id = await parent();
  editIssue(h.project, 41, (each) => {
    each.state = "closed";
  });
  await sync();
  expect((await ideaOf(id))?.doneAt).not.toBeNull();
  const { status } = await h.api("POST", `/api/ideas/${id}/children`, {
    title: "Which index?",
    flowId: flow(await h.state(), "Decide").id,
  });
  expect(status).toBe(409);
});

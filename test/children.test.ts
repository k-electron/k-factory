import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { AppState, Idea, Workspace } from "../src/shared/api.ts";
import { childCountWords } from "../web/src/children.ts";
import { addIssue, editIssue, readRepo } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * #91: a wayfinder decision filed as a sub-issue of an Idea's Issue becomes a child Idea on the
 * Flow that answers it, and the parent counts its children. A child blocked by an open issue
 * can't be Moved until that issue closes.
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
    title: "Search",
  });
  await eventually(async () => expect((await ideaOf(body.id))?.issue).toBe("#41"));
  return body.id;
}

async function ideaOf(id: string): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.id === id);
}

async function ideaOfIssue(number: number): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.issue === `#${number}`);
}

/** A sub-issue of #41. */
function sub(change: Parameters<typeof addIssue>[1]): number {
  const number = addIssue(h.project, change);
  editIssue(h.project, 41, (parent) => {
    parent.subIssues.push(number);
  });
  return number;
}

function stageNamed(state: AppState, name: string): string | undefined {
  return state.stages.find((stage) => stage.name === name)?.id;
}

function flowNamed(state: AppState, name: string): string | undefined {
  return state.flows.find((flow) => flow.name === name)?.id;
}

test("each wayfinder decision becomes a child Idea on the Flow that answers it", async () => {
  const parent = await added();
  const decide = sub({ title: "Which index?", labels: ["wayfinder:grilling"] });
  const prototype = sub({
    title: "Try the results page",
    labels: ["wayfinder:prototype"],
  });
  const research = sub({ title: "How do others rank?", labels: ["wayfinder:research"] });
  await sync();
  const state = await h.state();
  for (const [number, name] of [
    [decide, "Decide"],
    [prototype, "Prototype"],
    [research, "Research"],
  ] as const) {
    const child = await ideaOfIssue(number);
    expect(child, name).toMatchObject({
      parentId: parent,
      stageId: stageNamed(state, name),
      flowId: flowNamed(state, name),
    });
  }
  expect((await ideaOf(parent))?.tickets).toEqual([]);
  // k-factory labels each child `idea`, so it is read with the Workspace's Issues from then on.
  const labels = readRepo(h.project).issues.find(
    (issue) => issue.number === decide,
  )?.labels;
  expect(labels).toEqual(expect.arrayContaining(["idea", "wayfinder:grilling"]));
});

test("an `idea` sub-issue is a child placed by its stage label, and a task stays a Ticket", async () => {
  const parent = await added();
  const child = sub({ title: "Ranking", labels: ["idea", "stage:spec"] });
  const task = sub({ title: "Add the index migration", labels: ["wayfinder:task"] });
  await sync();
  const state = await h.state();
  expect(await ideaOfIssue(child)).toMatchObject({
    parentId: parent,
    stageId: stageNamed(state, "Spec"),
  });
  expect(await ideaOfIssue(task)).toBeUndefined();
  expect((await ideaOf(parent))?.tickets).toMatchObject([{ number: task }]);
});

test("a stage label places a wayfinder child, as it does any Issue", async () => {
  await added();
  const decide = sub({
    title: "Which index?",
    labels: ["wayfinder:grilling", "stage:decide"],
  });
  await sync();
  expect((await ideaOfIssue(decide))?.stageId).toBe(
    stageNamed(await h.state(), "Decide"),
  );
});

test("the parent counts its children done, closed ones it never imported included", async () => {
  const parent = await added();
  sub({ title: "Which index?", labels: ["wayfinder:grilling"] });
  const closed = sub({
    title: "Which analyser?",
    labels: ["wayfinder:grilling"],
    state: "closed",
  });
  sub({ title: "Add the index migration", labels: ["wayfinder:task"] });
  await sync();
  expect((await ideaOf(parent))?.children).toEqual({ done: 1, total: 2 });
  expect(await ideaOfIssue(closed)).toBeUndefined();
});

test("an Idea with no children counts none", async () => {
  const parent = await added();
  await sync();
  expect((await ideaOf(parent))?.children).toEqual({ done: 0, total: 0 });
  expect((await ideaOf(parent))?.parentId).toBeNull();
});

test("a child blocked by an open issue can't be Moved until it closes", async () => {
  await added();
  const index = sub({ title: "Which index?", labels: ["wayfinder:grilling"] });
  const ranking = sub({
    title: "How should results rank?",
    labels: ["wayfinder:grilling"],
    blockedBy: [index],
  });
  await sync();
  // The children's Stage labels are written behind the first sync; let that finish first.
  await sync();
  const child = await ideaOfIssue(ranking);
  expect(child?.waitingOn).toEqual([{ number: index, title: "Which index?" }]);
  const refused = await h.api<{ error: string }>(
    "POST",
    `/api/ideas/${child?.id}/moves`,
    {
      to: null,
    },
  );
  expect(refused.status).toBe(409);
  expect(refused.body.error).toContain(`#${index}`);

  editIssue(h.project, index, (issue) => {
    issue.state = "closed";
  });
  await sync();
  expect((await ideaOfIssue(ranking))?.waitingOn).toEqual([]);
  const moved = await h.api("POST", `/api/ideas/${child?.id}/moves`, { to: null });
  expect(moved.status).toBe(200);
});

test("a sub-issue already labelled idea still lands on its decision's Flow", async () => {
  const parent = await added();
  const decide = sub({ title: "Which index?", labels: ["idea", "wayfinder:grilling"] });
  await sync();
  await sync();
  const state = await h.state();
  expect(await ideaOfIssue(decide)).toMatchObject({
    parentId: parent,
    stageId: stageNamed(state, "Decide"),
    flowId: flowNamed(state, "Decide"),
  });
});

test("a stage label places a wayfinder child on its decision's Flow", async () => {
  await added();
  const decide = sub({
    title: "Which index?",
    labels: ["wayfinder:grilling", "stage:decide"],
  });
  await sync();
  expect((await ideaOfIssue(decide))?.flowId).toBe(flowNamed(await h.state(), "Decide"));
});

test("a child's lock lifts when its blocker closes, even after its parent is Done", async () => {
  const parent = await added();
  const index = sub({ title: "Which index?", labels: ["wayfinder:grilling"] });
  const ranking = sub({
    title: "How should results rank?",
    labels: ["wayfinder:grilling"],
    blockedBy: [index],
  });
  await sync();
  await sync();
  editIssue(h.project, 41, (issue) => {
    issue.state = "closed";
  });
  await sync();
  expect((await ideaOf(parent))?.doneAt).not.toBeNull();
  expect((await ideaOfIssue(ranking))?.waitingOn).toHaveLength(1);
  editIssue(h.project, index, (issue) => {
    issue.state = "closed";
  });
  await sync();
  expect((await ideaOfIssue(ranking))?.waitingOn).toEqual([]);
});

test("a child taken off its map, or whose parent is deleted, is a child no more", async () => {
  const parent = await added();
  const index = sub({ title: "Which index?", labels: ["wayfinder:grilling"] });
  const ranking = sub({
    title: "How should results rank?",
    labels: ["wayfinder:grilling"],
    blockedBy: [index],
  });
  await sync();
  await sync();
  editIssue(h.project, 41, (issue) => {
    issue.subIssues = issue.subIssues.filter((number) => number !== index);
  });
  await sync();
  expect((await ideaOfIssue(index))?.parentId).toBeNull();

  await h.api("DELETE", `/api/ideas/${parent}`);
  expect(await ideaOfIssue(ranking)).toMatchObject({ parentId: null, waitingOn: [] });
});

test("a child deleted while a sync reads its parent's sub-issues stays deleted (#781)", async () => {
  const parent = await added();
  const index = sub({ title: "Which index?", labels: ["wayfinder:grilling"] });
  await sync();
  const child = await ideaOfIssue(index);
  if (!child) throw new Error("no child");
  // A second decision, so the sync reads the parent's sub-issues afresh; the sync then waits
  // on the blocked-by read that follows, as the child is deleted.
  sub({ title: "Which ranking?", labels: ["wayfinder:grilling"] });
  const hold = join(h.project, "gh-hold-path");
  writeFileSync(hold, `issues/${index}/dependencies`);
  const syncing = sync();
  await eventually(() =>
    expect(
      h
        .ghCalls()
        .some(
          (call) =>
            call.status === undefined &&
            call.args.join(" ").includes(`issues/${index}/dependencies`),
        ),
    ).toBe(true),
  );
  expect((await h.api("DELETE", `/api/ideas/${child.id}`)).status).toBe(204);
  rmSync(hold);
  await syncing;
  await sync();
  expect(await ideaOfIssue(index)).toBeUndefined();
  expect(readRepo(h.project).issues.find((issue) => issue.number === index)?.state).toBe(
    "closed",
  );
  expect(await ideaOf(parent)).toBeDefined();
});

test("a child that can't be labelled idea says so on the Workspace", async () => {
  await added();
  const decide = sub({ title: "Which index?", labels: ["wayfinder:grilling"] });
  writeFileSync(join(h.project, "gh-fail-path"), `issues/${decide}/labels`);
  await sync();
  const workspace = (await h.state()).workspaces.find((each) => each.id === ws.id);
  expect(workspace?.syncError).toContain(`#${decide}`);
});

test("the parent's count reads as a figure: how many are done strong, the rest muted (ticket 836)", () => {
  expect(childCountWords({ done: 1, total: 3 })).toEqual({
    value: "1",
    rest: "of 3 children done",
  });
  expect(childCountWords({ done: 0, total: 0 })).toBeUndefined();
});

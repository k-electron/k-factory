import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { readRepo } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * #787: the store is the record and GitHub follows it, with no two-phase commit. An Issue that
 * GitHub opened but the store never recorded, because the Host died or the answer was lost, is
 * found by the next sync and linked to its Idea, and an Idea still without an Issue gets one.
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
const ideas = async () => (await h.state()).ideas;
const ideaOf = async (id: string) => (await ideas()).find((idea) => idea.id === id);

/** Turns a fake gh switch on, and returns how to turn it off. */
function turnOn(name: string, only = ""): () => void {
  const file = join(h.project, name);
  writeFileSync(file, only);
  return () => rmSync(file, { force: true });
}

async function add(title: string): Promise<string> {
  const { body } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title });
  return body.id;
}

test("an Issue GitHub opened though its call failed is linked to its Idea by the next sync", async () => {
  const off = turnOn("gh-fail-answers");
  const id = await add("Search");
  await eventually(async () => expect((await ideaOf(id))?.issueError).not.toBe(""));
  off();
  await sync();
  await eventually(async () => expect((await ideaOf(id))?.issue).toBe("#41"));
  expect(readRepo(h.project).issues.map((issue) => issue.number)).toEqual([41]);
  expect((await ideaOf(id))?.notes).toBe("");
});

test("an Issue opened as the Host died is linked to its Idea after the restart", async () => {
  const release = turnOn("gh-hold-answers", "POST /project/issues");
  const id = await add("Search");
  await eventually(() => expect(readRepo(h.project).issues).toHaveLength(1));
  await h.crash(release);
  expect((await ideaOf(id))?.issue).toBe("");
  await sync();
  await eventually(async () => expect((await ideaOf(id))?.issue).toBe("#41"));
  expect(readRepo(h.project).issues.map((issue) => issue.number)).toEqual([41]);
});

test("a decision whose Issue went under its parent's as the Host died stays one decision", async () => {
  const parent = await add("Search");
  await eventually(async () => expect((await ideaOf(parent))?.issue).toBe("#41"));
  const decide = (await h.state()).flows.find((flow) => flow.name === "Decide");
  // GitHub puts the new Issue under its parent's, and the Host dies before hearing so.
  const release = turnOn("gh-hold-answers", "POST /sub_issues");
  const { body: child } = await h.api<Idea>("POST", `/api/ideas/${parent}/children`, {
    title: "Which index?",
    flowId: decide?.id,
  });
  await eventually(() =>
    expect(readRepo(h.project).issues.find((i) => i.number === 41)?.subIssues).toEqual([
      42,
    ]),
  );
  await h.crash(release);
  expect((await ideaOf(child.id))?.issue).toBe("");
  await sync();
  await eventually(async () => expect((await ideaOf(child.id))?.issue).toBe("#42"));
  const children = (await ideas()).filter((idea) => idea.parentId === parent);
  expect(children.map((idea) => idea.id)).toEqual([child.id]);
  expect(readRepo(h.project).issues).toHaveLength(2);
});

test("an Idea added while GitHub was down gets its Issue from a sync once it is back", async () => {
  const off = turnOn("gh-silent");
  const id = await add("Search");
  await eventually(async () => expect((await ideaOf(id))?.issueError).not.toBe(""));
  off();
  await sync();
  await eventually(async () => expect((await ideaOf(id))?.issue).toBe("#41"));
});

test("an Issue whose Idea was deleted while GitHub was down is closed by a sync once it is back", async () => {
  const id = await add("Search");
  await eventually(async () => expect((await ideaOf(id))?.issue).toBe("#41"));
  await sync();
  const off = turnOn("gh-fail-path", "PATCH /issues/41");
  await h.api("DELETE", `/api/ideas/${id}`);
  await eventually(() =>
    expect(
      h.ghCalls().some((call) => call.args.includes("PATCH") && call.status !== 200),
    ).toBe(true),
  );
  off();
  // Nothing else changed on GitHub, so its list of Issues answers 304.
  await sync();
  await eventually(() => expect(readRepo(h.project).issues[0]?.state).toBe("closed"));
});

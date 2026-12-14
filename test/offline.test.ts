import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, MoveResponse, Stage, Workspace } from "../src/shared/api.ts";
import { addIssue, editIssue, readRepo } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * #89: changes made on the board while GitHub can't be reached are kept, marked Not synced yet,
 * and pushed on the next sync. A field GitHub changed meanwhile is kept, and the Idea says the
 * board's edit wasn't applied.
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
const offline = () => writeFileSync(join(h.project, "gh-silent"), "");
/**
 * GitHub is back, once the writes queued while it was away have run and failed: a sync runs
 * after them, so waiting for one (which fails too) means none of them reaches GitHub late.
 */
async function online() {
  await sync();
  rmSync(join(h.project, "gh-silent"), { force: true });
}

async function stage(name: string): Promise<Stage> {
  const found = (await h.state()).stages.find((s) => s.name === name);
  if (!found) throw new Error(`No Stage ${name}`);
  return found;
}

async function ideaOf(id: string): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.id === id);
}

/** An Idea added on the board once its Issue has opened and the board has noted it. */
async function added() {
  const { body } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title: "Dark mode",
    notes: "Follow the system",
  });
  await eventually(async () => expect((await ideaOf(body.id))?.issue).toBe("#41"));
  await sync();
  return body.id;
}

const issue = () => readRepo(h.project).issues[0];
const move = (id: string, to: string | null) =>
  h.api<MoveResponse>("POST", `/api/ideas/${id}/moves`, { to });

test("an Idea on GitHub as the board has it is synced", async () => {
  const id = await added();
  expect(await ideaOf(id)).toMatchObject({ unsynced: false, notApplied: [] });
});

test("a Move, an edit and a Finish made offline show Not synced yet, and reach GitHub once it is back", async () => {
  const id = await added();
  offline();
  await move(id, (await stage("Grill")).id);
  await h.api("PATCH", `/api/ideas/${id}`, { title: "Dark theme" });
  await pause(300);
  expect(await ideaOf(id)).toMatchObject({ unsynced: true });
  expect(issue()).toMatchObject({ title: "Dark mode", labels: ["idea"] });

  await online();
  await sync();
  await eventually(() =>
    expect(issue()).toMatchObject({
      title: "Dark theme",
      labels: ["idea", "stage:grill"],
    }),
  );
  await eventually(async () => expect((await ideaOf(id))?.unsynced).toBe(false));

  offline();
  await h.api("POST", `/api/ideas/${id}/finish`, {});
  await pause(300);
  expect(await ideaOf(id)).toMatchObject({ unsynced: true });
  await online();
  await sync();
  await eventually(() =>
    expect(issue()).toMatchObject({ state: "closed", labels: ["idea"] }),
  );
  await eventually(async () => expect((await ideaOf(id))?.unsynced).toBe(false));
});

test("a body changed on GitHub survives an offline notes edit, and the Idea says the edit wasn't applied", async () => {
  const id = await added();
  offline();
  await h.api("PATCH", `/api/ideas/${id}`, { notes: "Use the OS setting" });
  editIssue(h.project, 41, (each) => {
    each.body = "## Spec\nWritten by the agent";
  });
  await online();
  await sync();
  await pause(300);
  expect(await ideaOf(id)).toMatchObject({
    notes: "## Spec\nWritten by the agent",
    unsynced: false,
    notApplied: [{ field: "notes", board: "Use the OS setting" }],
  });
  expect(issue()?.body).toBe("## Spec\nWritten by the agent");
});

test("a field nobody else changed is pushed as the board has it, beside one GitHub kept", async () => {
  const id = await added();
  offline();
  await h.api("PATCH", `/api/ideas/${id}`, {
    title: "Dark theme",
    notes: "Use the OS setting",
  });
  editIssue(h.project, 41, (each) => {
    each.body = "## Spec";
  });
  await online();
  await sync();
  await eventually(() =>
    expect(issue()).toMatchObject({ title: "Dark theme", body: "## Spec" }),
  );
  expect(await ideaOf(id)).toMatchObject({ title: "Dark theme", notes: "## Spec" });
});

test("a Move made offline that GitHub moved elsewhere meanwhile isn't applied, and says so", async () => {
  const id = await added();
  offline();
  await move(id, (await stage("Grill")).id);
  editIssue(h.project, 41, (each) => {
    each.labels = ["idea", "stage:spec"];
  });
  await online();
  await sync();
  await pause(300);
  expect(await ideaOf(id)).toMatchObject({
    stageId: (await stage("Spec")).id,
    notApplied: [{ field: "place", board: "Grill" }],
  });
  expect(issue()?.labels).toEqual(["idea", "stage:spec"]);
});

test("dismissing the note clears it", async () => {
  const id = await added();
  offline();
  await h.api("PATCH", `/api/ideas/${id}`, { notes: "Use the OS setting" });
  editIssue(h.project, 41, (each) => {
    each.body = "## Spec";
  });
  await online();
  await sync();
  await eventually(async () => expect((await ideaOf(id))?.notApplied).toHaveLength(1));
  expect((await h.api("DELETE", `/api/ideas/${id}/not-applied`)).status).toBe(204);
  expect((await ideaOf(id))?.notApplied).toEqual([]);
});

test("an Idea flagged for an unknown stage label isn't pushed back to the queue", async () => {
  addIssue(h.project, { title: "Search", labels: ["idea", "stage:polish"] });
  await sync();
  await sync();
  await pause(300);
  expect(issue()?.labels).toEqual(["idea", "stage:polish"]);
  expect((await h.state()).ideas[0]).toMatchObject({ unsynced: false });
});

test("a Move made offline from an Issue with two stage labels reaches GitHub", async () => {
  const id = await added();
  editIssue(h.project, 41, (each) => {
    each.labels = ["idea", "stage:grill", "stage:spec"];
  });
  await sync();
  offline();
  await move(id, (await stage("Spec")).id);
  await online();
  await sync();
  await eventually(() => expect(issue()?.labels).toEqual(["idea", "stage:spec"]));
  await eventually(async () => expect((await ideaOf(id))?.unsynced).toBe(false));
});

test("a Finish made offline while GitHub closed the Issue too is no clash, and its label stays", async () => {
  const id = await added();
  await move(id, (await stage("Grill")).id);
  await eventually(() => expect(issue()?.labels).toEqual(["idea", "stage:grill"]));
  await sync();
  offline();
  await h.api("POST", `/api/ideas/${id}/finish`, {});
  editIssue(h.project, 41, (each) => {
    each.state = "closed";
  });
  await online();
  await sync();
  await pause(300);
  expect(await ideaOf(id)).toMatchObject({ unsynced: false, notApplied: [] });
  expect(issue()).toMatchObject({ state: "closed", labels: ["idea", "stage:grill"] });
});

test("a label added on GitHub to a Done Idea's closed Issue stays", async () => {
  const id = await added();
  await move(id, (await stage("Grill")).id);
  await h.api("POST", `/api/ideas/${id}/finish`, {});
  await eventually(() => expect(issue()?.state).toBe("closed"));
  await sync();
  editIssue(h.project, 41, (each) => {
    each.labels = ["idea", "stage:polish"];
  });
  await sync();
  await sync();
  await pause(300);
  expect(issue()?.labels).toEqual(["idea", "stage:polish"]);
  expect(await ideaOf(id)).toMatchObject({ unsynced: false });
});

/** An Idea whose offline title and notes edits GitHub both overruled. */
async function overruled() {
  const id = await added();
  offline();
  await h.api("PATCH", `/api/ideas/${id}`, {
    title: "Dark theme",
    notes: "Use the OS setting",
  });
  editIssue(h.project, 41, (each) => {
    each.title = "Night mode";
    each.body = "## Spec";
  });
  await online();
  await sync();
  await eventually(async () => expect((await ideaOf(id))?.notApplied).toHaveLength(2));
  return id;
}

test("settling one field's note keeps the other's (ticket 363)", async () => {
  const id = await overruled();
  expect((await h.api("DELETE", `/api/ideas/${id}/not-applied/title`)).status).toBe(204);
  expect((await ideaOf(id))?.notApplied).toEqual([
    { field: "notes", board: "Use the OS setting" },
  ]);
});

test("a field's note that isn't one of the three is refused (ticket 363)", async () => {
  const id = await overruled();
  expect((await h.api("DELETE", `/api/ideas/${id}/not-applied/labels`)).status).toBe(400);
  expect((await ideaOf(id))?.notApplied).toHaveLength(2);
});

test("the Owner's notes put back after GitHub's were kept reach the Issue's body on the next sync (ticket 363)", async () => {
  const id = await overruled();
  await h.api("PATCH", `/api/ideas/${id}`, { notes: "Use the OS setting" });
  await h.api("DELETE", `/api/ideas/${id}/not-applied/notes`);
  await sync();
  await eventually(() => expect(issue()?.body).toBe("Use the OS setting"));
  await eventually(async () =>
    expect(await ideaOf(id)).toMatchObject({
      notes: "Use the OS setting",
      unsynced: false,
      notApplied: [{ field: "title", board: "Dark theme" }],
    }),
  );
});

/** An Idea whose offline Move to Grill and title edit GitHub both overruled. */
async function movedElsewhere() {
  const id = await added();
  offline();
  await move(id, (await stage("Grill")).id);
  await h.api("PATCH", `/api/ideas/${id}`, { title: "Dark theme" });
  editIssue(h.project, 41, (each) => {
    each.title = "Night mode";
    each.labels = ["idea", "stage:spec"];
  });
  await online();
  await sync();
  await eventually(async () => expect((await ideaOf(id))?.notApplied).toHaveLength(2));
  return id;
}

test("a Move of the Owner's settles the place in question, and keeps the title's note (ticket 363)", async () => {
  const id = await movedElsewhere();
  expect((await move(id, (await stage("Grill")).id)).status).toBe(200);
  expect(await ideaOf(id)).toMatchObject({
    stageId: (await stage("Grill")).id,
    notApplied: [{ field: "title", board: "Dark theme" }],
  });
});

test("a Finish settles the place in question too (ticket 363)", async () => {
  const id = await movedElsewhere();
  expect((await h.api("POST", `/api/ideas/${id}/finish`)).status).toBe(200);
  expect((await ideaOf(id))?.notApplied).toEqual([
    { field: "title", board: "Dark theme" },
  ]);
});

test("a Move to where the Idea already is leaves the place in question (ticket 363)", async () => {
  const id = await movedElsewhere();
  await move(id, (await stage("Spec")).id);
  expect((await ideaOf(id))?.notApplied).toHaveLength(2);
});

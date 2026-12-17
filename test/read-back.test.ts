import { renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, MoveResponse, Stage, Workspace } from "../src/shared/api.ts";
import { addIssue, editIssue, readRepo } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * #88: k-factory reads GitHub back. A change made on the Idea's Issue, by the Owner on GitHub or
 * by an agent, reaches the board after a sync, and a Move that comes from GitHub opens no
 * Session.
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

async function stage(name: string): Promise<Stage> {
  const found = (await h.state()).stages.find((s) => s.name === name);
  if (!found) throw new Error(`No Stage ${name}`);
  return found;
}

/** The Idea whose Issue is `#number`. */
async function ideaOf(number: number): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.issue === `#${number}`);
}

/** An Idea added on the board, once its Issue has opened; returns it and its Issue's number. */
async function added(title = "Dark mode") {
  const { body } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title,
    notes: "Follow the system",
  });
  const number = await eventually(() => {
    const issue = readRepo(h.project).issues.find((each) => each.title === title);
    expect(issue).toBeDefined();
    return issue?.number ?? 0;
  });
  await eventually(async () => expect((await ideaOf(number))?.id).toBe(body.id));
  return { id: body.id, number };
}

const move = (ideaId: string, to: string | null) =>
  h.api<MoveResponse>("POST", `/api/ideas/${ideaId}/moves`, { to });

test("an Issue labelled idea on GitHub appears in the Idea queue, once", async () => {
  const number = addIssue(h.project, { title: "Offline mode", body: "Work on a plane" });
  addIssue(h.project, { title: "Not an Idea", labels: ["bug"] });
  expect((await sync()).status).toBe(204);
  expect(await ideaOf(number)).toMatchObject({
    workspaceId: ws.id,
    title: "Offline mode",
    notes: "Work on a plane",
    stageId: null,
    doneAt: null,
  });
  await sync();
  expect((await h.state()).ideas).toHaveLength(1);
});

test("an Issue with a Stage's label arrives at that Stage, and no Session opens", async () => {
  const number = addIssue(h.project, {
    title: "Search",
    labels: ["idea", "stage:grill"],
  });
  await sync();
  expect((await ideaOf(number))?.stageId).toBe((await stage("Grill")).id);
  expect((await h.state()).sessions).toHaveLength(0);
});

test("changing the stage label on GitHub moves the Idea without a Session, and taking it off sends it to the queue", async () => {
  const { id, number } = await added();
  await move(id, null);
  editIssue(h.project, number, (issue) => {
    issue.labels = ["idea", "stage:spec"];
  });
  await sync();
  expect((await ideaOf(number))?.stageId).toBe((await stage("Spec")).id);
  expect((await h.state()).sessions).toHaveLength(0);
  const history = (await h.state()).moves.filter((m) => m.ideaId === id);
  expect(history.at(-1)).toMatchObject({ toStageId: (await stage("Spec")).id });
  editIssue(h.project, number, (issue) => {
    issue.labels = ["idea"];
  });
  await sync();
  expect((await ideaOf(number))?.stageId).toBeNull();
});

test("closing the Issue makes the Idea Done, not planned says so, and reopening brings it back", async () => {
  const { id, number } = await added();
  editIssue(h.project, number, (issue) => {
    issue.state = "closed";
    issue.stateReason = "completed";
  });
  await sync();
  expect((await ideaOf(number))?.doneAt).not.toBeNull();
  editIssue(h.project, number, (issue) => {
    issue.state = "open";
    issue.stateReason = null;
    issue.labels = ["idea", "stage:build"];
  });
  await sync();
  expect(await ideaOf(number)).toMatchObject({
    doneAt: null,
    stageId: (await stage("Build")).id,
  });
  editIssue(h.project, number, (issue) => {
    issue.state = "closed";
    issue.stateReason = "not_planned";
  });
  await sync();
  expect((await ideaOf(number))?.doneAt).not.toBeNull();
  const history = (await h.state()).moves.filter((m) => m.ideaId === id);
  expect(history.at(-1)).toMatchObject({ toDone: true, notPlanned: true });
  expect(history.filter((m) => m.toDone).map((m) => m.notPlanned)).toEqual([false, true]);
});

test("title and body edits on GitHub show on the board", async () => {
  const { number } = await added();
  editIssue(h.project, number, (issue) => {
    issue.title = "Dark theme";
    issue.body = "## Spec\nFollow the OS";
  });
  await sync();
  expect(await ideaOf(number)).toMatchObject({
    title: "Dark theme",
    notes: "## Spec\nFollow the OS",
  });
});

test("an unknown stage label leaves a new Idea in the queue with a flag, and a known one clears it", async () => {
  const number = addIssue(h.project, {
    title: "Search",
    labels: ["idea", "stage:polish"],
  });
  await sync();
  expect(await ideaOf(number)).toMatchObject({
    stageId: null,
    unknownStage: "stage:polish",
  });
  editIssue(h.project, number, (issue) => {
    issue.labels = ["idea", "stage:grill"];
  });
  await sync();
  expect(await ideaOf(number)).toMatchObject({
    stageId: (await stage("Grill")).id,
    unknownStage: "",
  });
});

test("a board change GitHub hasn't got yet stays through a sync", async () => {
  const { id, number } = await added();
  const release = h.holdGh();
  await move(id, (await stage("Grill")).id);
  await h.api("PATCH", `/api/ideas/${id}`, { title: "Dark theme" });
  const synced = sync();
  await pause(300);
  release();
  await synced;
  expect(await ideaOf(number)).toMatchObject({
    title: "Dark theme",
    stageId: (await stage("Grill")).id,
  });
  await eventually(() =>
    expect(readRepo(h.project).issues[0]).toMatchObject({
      title: "Dark theme",
      labels: ["idea", "stage:grill"],
    }),
  );
});

test("a board change syncs too, so a change on GitHub shows without asking", async () => {
  const { id } = await added();
  const number = addIssue(h.project, { title: "Offline mode" });
  await move(id, (await stage("Grill")).id);
  await eventually(async () => expect(await ideaOf(number)).toBeDefined());
});

test("the Workspace shows when it last read GitHub, and why it couldn't", async () => {
  const before = Date.now();
  await sync();
  const read = (await h.state()).workspaces[0];
  expect(read?.syncedAt).toBeGreaterThanOrEqual(before);
  expect(read).toMatchObject({ syncError: "", localOnly: false });
  writeFileSync(join(h.project, "gh-silent"), "");
  await sync();
  expect((await h.state()).workspaces[0]).toMatchObject({
    syncedAt: read?.syncedAt,
    syncError: "gh couldn't read the Issues and gave no reason",
  });
});

test("a Workspace with no GitHub repo says its state stays on the Host", async () => {
  writeFileSync(join(h.project, "no-github"), "");
  await sync();
  expect((await h.state()).workspaces[0]).toMatchObject({
    localOnly: true,
    syncedAt: null,
  });
});

test("a sync of an unchanged repo costs no rate limit", async () => {
  addIssue(h.project, { title: "Offline mode" });
  await sync();
  const calls = h.ghCalls().length;
  await sync();
  const reads = h.ghCalls().slice(calls);
  // The Issues once, then each open Idea's Tickets (#90) and the pull request closing it (ticket
  // 456): every one unchanged, so each is a 304.
  const issueReads = reads.filter(
    (call) => !/sub_issues|dependencies|timeline|pulls/.test(call.args[1] ?? ""),
  );
  expect(issueReads.map((call) => call.status)).toEqual([304]);
  expect(reads.every((call) => call.status === 304)).toBe(true);
});

test("an unknown stage label sends an Idea at a Stage to the queue, flagged, and a board Move clears the flag", async () => {
  const { id, number } = await added();
  await move(id, (await stage("Grill")).id);
  await eventually(() =>
    expect(readRepo(h.project).issues[0]?.labels).toEqual(["idea", "stage:grill"]),
  );
  editIssue(h.project, number, (issue) => {
    issue.labels = ["idea", "stage:polish"];
  });
  await sync();
  expect(await ideaOf(number)).toMatchObject({
    stageId: null,
    unknownStage: "stage:polish",
  });
  await move(id, (await stage("Spec")).id);
  expect(await ideaOf(number)).toMatchObject({ unknownStage: "" });
});

test("adding an Idea syncs too, so a change on GitHub shows without asking", async () => {
  const number = addIssue(h.project, { title: "Offline mode" });
  await added();
  await eventually(async () => expect(await ideaOf(number)).toBeDefined());
});

test("a deleted Idea's Issue is closed as not planned, and the Idea stays deleted", async () => {
  const { id, number } = await added();
  await h.api("DELETE", `/api/ideas/${id}`);
  await eventually(() =>
    expect(readRepo(h.project).issues[0]).toMatchObject({
      state: "closed",
      stateReason: "not_planned",
    }),
  );
  await sync();
  expect(await ideaOf(number)).toBeUndefined();
});

/** GitHub can't be reached until `back` is called. */
function offline() {
  const silent = join(h.project, "gh-silent");
  writeFileSync(silent, "");
  return { back: () => rmSync(silent, { force: true }) };
}

test("an Idea deleted while GitHub can't be reached stays deleted, and its Issue closes on a later sync (ticket 332)", async () => {
  const { id, number } = await added();
  const github = offline();
  await h.api("DELETE", `/api/ideas/${id}`);
  await sync(); // runs after the close, which fails
  github.back();

  await sync();
  expect(await ideaOf(number)).toBeUndefined();
  expect(readRepo(h.project).issues[0]).toMatchObject({
    state: "closed",
    stateReason: "not_planned",
  });
  await sync();
  expect(await ideaOf(number)).toBeUndefined();
});

test("an Idea deleted while its folder is missing has its Issue closed once the folder is back (#785)", async () => {
  const { id, number } = await added();
  renameSync(h.project, `${h.project}.away`);
  expect((await h.api("DELETE", `/api/ideas/${id}`)).status).toBe(204);
  renameSync(`${h.project}.away`, h.project);

  await sync();
  expect(await ideaOf(number)).toBeUndefined();
  expect(readRepo(h.project).issues[0]).toMatchObject({
    state: "closed",
    stateReason: "not_planned",
  });
});

test("an Idea deleted just before a restart stays deleted, and its Issue still closes (ticket 332)", async () => {
  const { id, number } = await added();
  const github = offline();
  await h.api("DELETE", `/api/ideas/${id}`);
  await h.restart();
  github.back();

  await sync();
  expect(await ideaOf(number)).toBeUndefined();
  expect(readRepo(h.project).issues[0]).toMatchObject({
    state: "closed",
    stateReason: "not_planned",
  });
});

test("an Idea added while a sync reads GitHub is added once", async () => {
  await added(); // The repo has its idea label, so opening an Issue is one call.
  // The read waits; the Idea's Issue reaches GitHub before the read and k-factory after it.
  const holdReads = join(h.project, "gh-hold-reads");
  const holdAnswers = join(h.project, "gh-hold-answers");
  writeFileSync(holdReads, "");
  const synced = sync();
  await pause(150);
  writeFileSync(holdAnswers, "");
  await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "Offline mode" });
  await pause(500);
  rmSync(holdReads);
  await pause(300);
  rmSync(holdAnswers);
  await synced;
  await sync();
  const titled = (await h.state()).ideas.filter((idea) => idea.title === "Offline mode");
  expect(titled).toHaveLength(1);
});

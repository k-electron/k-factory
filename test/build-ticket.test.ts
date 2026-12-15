import { afterEach, beforeEach, expect, test } from "vitest";
import type { AppState, Idea, MoveResponse, Workspace } from "../src/shared/api.ts";
import { addIssue, editIssue } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * Ticket 659 (decision #653): an open Ticket with no open blocker can be built on its own: a
 * fresh Session of the Idea at its Build Stage, `/implement #<ticket>` typed in and unsent, in
 * the Idea's worktree, without moving the Idea or changing which conversation a Move carries on.
 */
let h: Harness;
let ws: Workspace;
let idea: string;
let build: string;
let open: number;
let blocked: number;
let closed: number;

beforeEach(async () => {
  h = await startHarness();
  ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project })).body;
  idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "Dark mode" })
  ).body.id;
  await eventually(async () => expect((await ideaOf())?.issue).toBe("#41"));
  open = ticket("Add a theme switch");
  const blocker = ticket("Write colour tokens");
  blocked = ticket("Pick the palette", {
    title: "Pick the palette",
    blockedBy: [blocker],
  });
  closed = ticket("Draft the plan", { title: "Draft the plan", state: "closed" });
  await h.api("POST", `/api/workspaces/${ws.id}/sync`);
  const state = await h.state();
  build = state.stages.find((stage) => stage.name === "Build")?.id ?? "";
  await h.api<MoveResponse>("POST", `/api/ideas/${idea}/moves`, { to: build });
  await eventually(() => expect(h.launches()).toHaveLength(1));
});

afterEach(async () => {
  await h.close();
});

function ticket(title: string, change: Parameters<typeof addIssue>[1] = { title }) {
  const number = addIssue(h.project, { labels: [], ...change, title });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues.push(number);
  });
  return number;
}

async function ideaOf(): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((each) => each.id === idea);
}

const buildTicket = (number: number) =>
  h.api<{ sessionId: string; error?: string }>("POST", `/api/ideas/${idea}/sessions`, {
    policy: "fresh",
    ticket: number,
  });

test("Build on an open, unblocked Ticket opens a fresh Session at Build with /implement typed in", async () => {
  const opened = await buildTicket(open);
  expect(opened.status).toBe(201);

  const [first, second] = await eventually(() => {
    const all = h.launches();
    expect(all).toHaveLength(2);
    return all;
  });
  // A new conversation, in the same folder as the Idea's own Sessions: its worktree.
  expect(second?.args).not.toContain("--resume");
  expect(second?.cwd).toBe(first?.cwd);
  const typed = await eventually(() => {
    const got = h.launches()[1]?.pastes ?? [];
    expect(got).toHaveLength(1);
    return got;
  });
  expect(typed[0]).toBe(`/implement #${open}`);
  // Typed, never sent (ADR 0006).
  expect(h.launches()[1]?.input).toBe("");

  const state: AppState = await h.state();
  const session = state.sessions.find((each) => each.id === opened.body.sessionId);
  expect(session).toMatchObject({ ideaId: idea, stageId: build, ticket: open });
  expect((await ideaOf())?.stageId).toBe(build);
});

test("the Idea's own conversation stays the one a Move carries on", async () => {
  const own = (await h.state()).sessions.find((each) => each.ideaId === idea)?.id;
  await buildTicket(open);
  const review = (await h.state()).stages.find((stage) => stage.name === "Review")?.id;

  const moved = await h.api<MoveResponse>("POST", `/api/ideas/${idea}/moves`, {
    to: review,
  });

  expect(moved.body.sessionId).toBe(own);
});

test("a blocked, closed or unknown Ticket is refused, and nothing opens", async () => {
  for (const number of [blocked, closed, 999]) {
    const refused = await buildTicket(number);
    expect(refused.status).toBe(409);
  }
  expect(h.launches()).toHaveLength(1);
});

test("an Idea's own Sessions name no Ticket", async () => {
  const own = (await h.state()).sessions.find((each) => each.ideaId === idea);
  expect(own?.ticket).toBeNull();
});

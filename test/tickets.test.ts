import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, Ticket, Workspace } from "../src/shared/api.ts";
import { ticketCount } from "../web/src/tickets.ts";
import { addIssue, editIssue } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * #90: an Idea's tickets are the sub-issues of its Issue that aren't child Ideas, read from
 * GitHub on each sync, in GitHub's order, done once closed, and waiting on any open issue that
 * blocks them.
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
    title: "Dark mode",
  });
  await eventually(async () => expect((await ideaOf(body.id))?.issue).toBe("#41"));
  return body.id;
}

async function ideaOf(id: string): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.id === id);
}

/** A ticket: an issue with no `idea` label, made a sub-issue of #41. */
function ticket(title: string, change: Parameters<typeof addIssue>[1] = { title }) {
  const number = addIssue(h.project, { labels: [], ...change, title });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues.push(number);
  });
  return number;
}

test("an Idea with no sub-issues has no tickets", async () => {
  const id = await added();
  await sync();
  expect((await ideaOf(id))?.tickets).toEqual([]);
});

test("sub-issues show as tickets in GitHub's order, without child Ideas", async () => {
  const id = await added();
  const theme = ticket("Add a theme switch");
  const child = addIssue(h.project, { title: "Which palette?" });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues.push(child);
  });
  const tokens = ticket("Write colour tokens");
  await sync();
  expect((await ideaOf(id))?.tickets).toEqual([
    {
      number: theme,
      title: "Add a theme switch",
      done: false,
      url: `https://github.com/example/project/issues/${theme}`,
      waitingOn: [],
    },
    {
      number: tokens,
      title: "Write colour tokens",
      done: false,
      url: `https://github.com/example/project/issues/${tokens}`,
      waitingOn: [],
    },
  ]);
});

test("tickets added, closed or reordered on GitHub show after the next sync", async () => {
  const id = await added();
  const theme = ticket("Add a theme switch");
  await sync();
  const tokens = ticket("Write colour tokens");
  editIssue(h.project, theme, (each) => {
    each.state = "closed";
    each.stateReason = "completed";
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [tokens, theme];
  });
  await sync();
  expect((await ideaOf(id))?.tickets).toMatchObject([
    { number: tokens, done: false },
    { number: theme, done: true },
  ]);
});

test("a ticket blocked by an open issue waits on it, until it closes", async () => {
  const id = await added();
  const tokens = ticket("Write colour tokens");
  const theme = ticket("Add a theme switch", { title: "", blockedBy: [tokens] });
  await sync();
  expect((await ideaOf(id))?.tickets).toMatchObject([
    { number: tokens, waitingOn: [] },
    { number: theme, waitingOn: [{ number: tokens, title: "Write colour tokens" }] },
  ]);
  editIssue(h.project, tokens, (each) => {
    each.state = "closed";
  });
  const before = h.ghCalls().length;
  await sync();
  expect((await ideaOf(id))?.tickets).toMatchObject([
    { number: tokens, done: true },
    { number: theme, waitingOn: [] },
  ]);
  // What blocks a ticket is read from that ticket, and only while it is open.
  const paths = h
    .ghCalls()
    .slice(before)
    .map((call) => call.args[1] ?? "");
  expect(
    paths.some((path) => path.includes(`issues/${theme}/dependencies/blocked_by`)),
  ).toBe(true);
  expect(paths.some((path) => path.includes(`issues/${tokens}/dependencies`))).toBe(
    false,
  );
});

test("an Idea finished on GitHub as its last ticket closes shows every ticket done", async () => {
  const id = await added();
  const tokens = ticket("Write colour tokens");
  await sync();
  editIssue(h.project, tokens, (each) => {
    each.state = "closed";
  });
  editIssue(h.project, 41, (parent) => {
    parent.state = "closed";
    parent.stateReason = "completed";
  });
  await sync();
  const idea = await ideaOf(id);
  expect(idea?.doneAt).not.toBeNull();
  expect(idea?.tickets).toMatchObject([{ number: tokens, done: true }]);
});

test("a failed tickets read names the Idea's Issue, and other Ideas' tickets are still read", async () => {
  await added();
  const { body } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title: "Search",
  });
  await eventually(async () => expect((await ideaOf(body.id))?.issue).toBe("#42"));
  const filters = addIssue(h.project, { title: "Add filters", labels: [] });
  editIssue(h.project, 42, (parent) => {
    parent.subIssues.push(filters);
  });
  writeFileSync(join(h.project, "gh-fail-path"), "issues/41/sub_issues");
  await sync();
  const state = await h.state();
  expect(state.workspaces.find((each) => each.id === ws.id)?.syncError).toMatch(/#41/);
  expect((await ideaOf(body.id))?.tickets).toMatchObject([{ number: filters }]);
});

test("a sync with nothing changed reads the tickets again at no cost to the rate limit", async () => {
  const id = await added();
  ticket("Add a theme switch");
  await sync();
  const before = h.ghCalls().length;
  await sync();
  const calls = h.ghCalls().slice(before);
  const ticketReads = calls.filter((call) =>
    /sub_issues|dependencies/.test(call.args[1] ?? ""),
  );
  expect(ticketReads.length).toBeGreaterThan(0);
  expect(ticketReads.every((call) => call.status === 304)).toBe(true);
  expect((await ideaOf(id))?.tickets).toHaveLength(1);
});

test("the count reads as a figure: how many are done strong, out of how many muted (ticket 836)", () => {
  const ticket = (done: boolean) => ({ done }) as Ticket;
  expect(ticketCount([ticket(true), ticket(false), ticket(false)])).toEqual({
    value: "1",
    rest: "of 3 done",
    long: "1 of 3 tickets done",
  });
  expect(ticketCount([])).toBeUndefined();
});

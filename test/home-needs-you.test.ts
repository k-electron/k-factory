import { expect, test } from "vitest";
import type {
  Idea,
  Session,
  SessionAttention,
  SessionEnding,
  Workspace,
} from "../src/shared/api.ts";
import { answerPlace, needsYouRows } from "../web/src/attention.ts";

/** Ticket 471 (#177): Home lists the Sessions that need the Owner, across every Workspace. */

const workspace = (id: string): Workspace => ({ id, name: id }) as unknown as Workspace;
const idea = (id: string, workspaceId: string, doneAt: number | null = null): Idea =>
  ({ id, workspaceId, title: id, doneAt }) as unknown as Idea;
const session = (
  id: string,
  ideaId: string | null,
  attention: SessionAttention | null,
  {
    createdAt = 0,
    workspaceId = null,
    ending = null,
  }: {
    createdAt?: number;
    workspaceId?: string | null;
    ending?: SessionEnding | null;
  } = {},
): Session =>
  ({
    id,
    ideaId,
    workspaceId,
    attention,
    createdAt,
    ending,
    state: ending === null ? "running" : ending.kind === "exited" ? "exited" : "stopped",
  }) as unknown as Session;

const workspaces = [workspace("alpha"), workspace("beta")];
const ideas = [idea("share", "alpha"), idea("tour", "alpha"), idea("digest", "beta")];
const ids = (rows: ReturnType<typeof needsYouRows>) =>
  rows.map((row) => `${row.kind}:${row.session.id}`);

test("Waiting Sessions come first, then Bells, each in Home's order of Workspaces, oldest first", () => {
  const sessions = [
    session("bell-alpha", "tour", "bell", { createdAt: 1 }),
    session("wait-beta", "digest", "waiting", { createdAt: 1 }),
    session("wait-alpha-new", "share", "waiting", { createdAt: 5 }),
    session("wait-alpha-old", "tour", "waiting", { createdAt: 2 }),
    session("quiet", "share", null),
  ];
  expect(ids(needsYouRows({ workspaces, ideas, sessions }))).toEqual([
    "waiting:wait-alpha-old",
    "waiting:wait-alpha-new",
    "waiting:wait-beta",
    "bell:bell-alpha",
  ]);
});

test("each row names its Idea and Workspace; a Workspace Session's names its Workspace alone", () => {
  const sessions = [
    session("share-1", "share", "waiting"),
    session("setup", null, "bell", { workspaceId: "beta" }),
  ];
  const [share, setup] = needsYouRows({ workspaces, ideas, sessions });
  expect(share?.idea?.title).toBe("share");
  expect(share?.workspace.name).toBe("alpha");
  expect(setup?.idea).toBeUndefined();
  expect(setup?.workspace.name).toBe("beta");
});

test("nothing needs the Owner: no rows", () => {
  expect(
    needsYouRows({ workspaces, ideas, sessions: [session("a", "share", null)] }),
  ).toEqual([]);
});

test("on a phone, Answer opens a Waiting or Bell Session in the Reading view, at the question (ticket 178)", () => {
  for (const attention of ["waiting", "bell"] as const)
    expect(answerPlace(session("w", "share", attention), false)).toEqual({
      page: "terminal",
      sessionId: "w",
      view: "reading",
    });
});

test("on a wide screen, and for a Session needing nothing, it opens in the Device's view", () => {
  for (const attention of ["waiting", "bell"] as const)
    expect(answerPlace(session("w", "share", attention), true)).toEqual({
      page: "terminal",
      sessionId: "w",
    });
  expect(answerPlace(session("r", "share", null), false)).toEqual({
    page: "terminal",
    sessionId: "r",
  });
});

/** Ticket 472: an Idea's Session that ended by itself joins the rows (Intent 11's trigger). */

test("an Idea's Session that Exited or Stopped by itself comes after Waiting and before Bell", () => {
  const sessions = [
    session("bell", "tour", "bell"),
    session("stopped", "digest", null, { ending: { kind: "stopped" } }),
    session("exited", "share", null, {
      createdAt: 3,
      ending: { kind: "exited", code: 0, signal: null },
    }),
    session("wait", "digest", "waiting"),
  ];
  expect(ids(needsYouRows({ workspaces, ideas, sessions }))).toEqual([
    "waiting:wait",
    "ended:exited",
    "ended:stopped",
    "bell:bell",
  ]);
});

test("a closed Session, a Done Idea's and a Workspace Session that ended need nothing", () => {
  const sessions = [
    session("closed", "share", null, { ending: { kind: "closed" } }),
    session("done", "finished", null, { ending: { kind: "stopped" } }),
    session("setup", null, null, {
      workspaceId: "alpha",
      ending: { kind: "exited", code: 0, signal: null },
    }),
  ];
  expect(
    needsYouRows({
      workspaces,
      ideas: [...ideas, idea("finished", "alpha", 9)],
      sessions,
    }),
  ).toEqual([]);
});

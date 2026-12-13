import { expect, test } from "vitest";
import type { Idea, Move, Session, SessionAttention } from "../src/shared/api.ts";
import {
  needsYouByFlow,
  needsYouByWorkspace,
  needsYouCount,
  needsYouWords,
} from "../web/src/attention.ts";
import { lineToOpen } from "../web/src/metro.ts";

/** Ticket 452 (#172): what Sessions need from the Owner rolls up beyond their chips. */

const idea = (id: string, workspaceId: string, flowId: string | null): Idea =>
  ({ id, workspaceId, flowId, stageId: "grill", doneAt: null }) as unknown as Idea;
const session = (
  id: string,
  ideaId: string | null,
  attention: SessionAttention | null,
  workspaceId: string | null = null,
): Session => ({ id, ideaId, workspaceId, attention }) as unknown as Session;
const move = (ideaId: string, at: number): Move =>
  ({ id: `${ideaId}-${at}`, ideaId, createdAt: at }) as unknown as Move;

const ideas = [
  idea("share", "alpha", "grill"),
  idea("dark", "alpha", "grill"),
  idea("tour", "alpha", "wayfinder"),
  idea("digest", "beta", "grill"),
];

test("Sessions are counted, not Ideas, Waiting and Bell apart, by Workspace", () => {
  const sessions = [
    session("1", "share", "waiting"),
    session("2", "share", "waiting"),
    session("3", "tour", "bell"),
    session("4", "dark", null),
    session("5", "digest", null),
  ];
  const byWorkspace = needsYouByWorkspace(sessions, ideas);
  expect(byWorkspace.get("alpha")).toEqual({ waiting: 2, bell: 1 });
  expect(byWorkspace.get("beta") ?? { waiting: 0, bell: 0 }).toEqual({
    waiting: 0,
    bell: 0,
  });
  expect(needsYouCount(sessions)).toBe(3);
});

test("a Workspace Session counts on its Workspace, though it is on no Flow", () => {
  const sessions = [session("s", null, "waiting", "beta")];
  expect(needsYouByWorkspace(sessions, ideas).get("beta")).toEqual({
    waiting: 1,
    bell: 0,
  });
  expect([...needsYouByFlow(sessions, ideas).keys()]).toEqual([]);
});

test("a Workspace's Flows each count what their Ideas' Sessions need", () => {
  const sessions = [
    session("1", "share", "waiting"),
    session("2", "tour", "bell"),
    session("3", "digest", "waiting"),
  ];
  const alpha = ideas.filter((each) => each.workspaceId === "alpha");
  const byFlow = needsYouByFlow(sessions, alpha);
  expect(byFlow.get("grill")).toEqual({ waiting: 1, bell: 0 });
  expect(byFlow.get("wayfinder")).toEqual({ waiting: 0, bell: 1 });
});

test("the words say each count, Waiting first, never a number alone", () => {
  expect(needsYouWords({ waiting: 0, bell: 0 })).toEqual([]);
  expect(needsYouWords({ waiting: 1, bell: 0 })).toEqual(["1 Waiting"]);
  expect(needsYouWords({ waiting: 3, bell: 1 })).toEqual(["3 Waiting", "1 Bell"]);
  expect(needsYouWords({ waiting: 0, bell: 2 })).toEqual(["2 Bells"]);
});

test("the board opens on the Flow with a Waiting Session, else a Bell, else what moved last", () => {
  const alpha = ideas.filter((each) => each.workspaceId === "alpha");
  const moves = [move("share", 1), move("tour", 2)];
  const lines = ["grill", "wayfinder"];
  expect(lineToOpen(alpha, moves, lines, [])).toBe("wayfinder");
  expect(lineToOpen(alpha, moves, lines, [session("1", "share", "waiting")])).toBe(
    "grill",
  );
  expect(lineToOpen(alpha, moves, lines, [session("1", "share", "bell")])).toBe("grill");
  expect(
    lineToOpen(alpha, moves, lines, [
      session("1", "share", "bell"),
      session("2", "tour", "waiting"),
    ]),
  ).toBe("wayfinder");
  // Two Flows alike: the board's own order decides, so it opens the same way each time.
  expect(
    lineToOpen(alpha, moves, lines, [
      session("2", "tour", "waiting"),
      session("1", "share", "waiting"),
    ]),
  ).toBe("grill");
});

import { expect, test } from "vitest";
import type {
  AppState,
  Idea,
  Move,
  Session,
  SessionEnding,
  Workspace,
} from "../src/shared/api.ts";
import { lookAt, sinceLook, sinceWords, thenState } from "../web/src/sinceLook.ts";

/** #350: Home says what moved in each Workspace since this Device last showed it. */

const workspace = (id: string): Workspace => ({ id, name: id }) as unknown as Workspace;
const idea = (
  id: string,
  workspaceId: string,
  stageId: string | null,
  doneAt: number | null = null,
  flowId: string | null = "grill",
): Idea => ({ id, workspaceId, title: id, stageId, doneAt, flowId }) as unknown as Idea;
const move = (
  ideaId: string,
  createdAt: number,
  fromStageId: string | null,
  toStageId: string | null,
  { fromDone = false, toDone = false, notPlanned = false } = {},
): Move =>
  ({
    id: `${ideaId}-${createdAt}`,
    ideaId,
    fromStageId,
    toStageId,
    fromDone,
    toDone,
    notPlanned,
    createdAt,
  }) as unknown as Move;
const session = (
  id: string,
  ideaId: string | null,
  createdAt: number,
  ending: SessionEnding | null = null,
  workspaceId: string | null = null,
): Session => ({ id, ideaId, workspaceId, createdAt, ending }) as unknown as Session;

const state = (parts: Partial<AppState>): AppState =>
  ({
    workspaces: [workspace("alpha"), workspace("beta")],
    ideas: [],
    sessions: [],
    moves: [],
    flows: [
      { id: "grill", stageIds: ["grill", "spec", "build"] },
      { id: "small", stageIds: ["build", "review"] },
    ],
    ...parts,
  }) as unknown as AppState;

const ideas = [
  idea("share", "alpha", "spec"),
  idea("tour", "alpha", null, 40),
  idea("digest", "beta", "grill"),
];

test("a look records the newest Move and Session it saw, and the Sessions still running", () => {
  const seen = state({
    ideas,
    moves: [move("share", 10, null, "grill"), move("digest", 30, null, "grill")],
    sessions: [
      session("s1", "share", 11),
      session("s2", "share", 12, { kind: "exited", code: 0 } as SessionEnding),
      session("setup", null, 20, null, "alpha"),
    ],
  });
  expect(lookAt(seen, "alpha")).toEqual({ moveAt: 10, sessionAt: 12, running: ["s1"] });
  expect(lookAt(seen, "beta")).toEqual({ moveAt: 30, sessionAt: 0, running: [] });
});

test("since a look: Moves, Ideas done, Sessions started, and Sessions that ended by themselves", () => {
  const look = { moveAt: 10, sessionAt: 12, running: ["s1", "s3", "s4"] };
  const now = state({
    ideas,
    moves: [
      move("share", 10, null, "grill"),
      move("share", 20, "grill", "spec"),
      move("tour", 30, "spec", null, { toDone: true }),
      move("digest", 31, "grill", "spec"),
    ],
    sessions: [
      session("s1", "share", 11, { kind: "exited", code: 0 } as SessionEnding),
      session("s3", "share", 11, { kind: "stopped" }),
      session("s4", "share", 11, { kind: "closed" }),
      session("s5", "share", 21),
      session("s6", "tour", 22, { kind: "exited", code: 1 } as SessionEnding),
      session("setup", null, 25, null, "alpha"),
    ],
  });
  expect(sinceLook(now, "alpha", look)).toEqual({
    moves: 1,
    done: 1,
    started: 2,
    exited: 2,
    stopped: 1,
  });
});

test("with no look kept, nothing moved", () => {
  const now = state({ ideas, moves: [move("share", 20, null, "grill")] });
  expect(sinceLook(now, "alpha", undefined)).toEqual({
    moves: 0,
    done: 0,
    started: 0,
    exited: 0,
    stopped: 0,
  });
});

test("an Issue closed as not planned is a Move, not an Idea Done", () => {
  const now = state({
    ideas,
    moves: [move("tour", 30, "spec", null, { toDone: true, notPlanned: true })],
  });
  expect(
    sinceLook(now, "alpha", { moveAt: 10, sessionAt: 0, running: [] }),
  ).toMatchObject({
    moves: 1,
    done: 0,
  });
});

test("the line says each part in digits, singular or plural, and nothing when nothing moved", () => {
  expect(sinceWords({ moves: 2, done: 0, started: 0, exited: 1, stopped: 0 })).toBe(
    "Since you last looked: 2 Moves, 1 Session Exited",
  );
  expect(sinceWords({ moves: 1, done: 2, started: 1, exited: 0, stopped: 3 })).toBe(
    "Since you last looked: 1 Move, 2 Ideas Done, 1 Session started, 3 Sessions Stopped",
  );
  expect(sinceWords({ moves: 0, done: 0, started: 0, exited: 0, stopped: 0 })).toBeNull();
});

test("then: each Idea that Moved since the look stands where it was before its first Move since", () => {
  const look = { moveAt: 10, sessionAt: 0, running: [] };
  const now = state({
    ideas,
    moves: [
      move("share", 5, null, "grill"),
      move("share", 20, "grill", "build"),
      move("share", 25, "build", "spec"),
      move("tour", 30, null, null, { toDone: true }),
      move("digest", 31, "grill", "grill"),
    ],
  });
  const then = thenState(now, "alpha", look);
  const at = (id: string) => then.ideas.find((each) => each.id === id);
  expect(at("share")).toMatchObject({ stageId: "grill", doneAt: null });
  // From the Idea queue: no Stage and not Done.
  expect(at("tour")).toMatchObject({ stageId: null, doneAt: null });
  // Another Workspace's Ideas are as they are.
  expect(at("digest")).toMatchObject({ stageId: "grill" });
  // The state it came from is untouched.
  expect(now.ideas.find((each) => each.id === "share")?.stageId).toBe("spec");
});

test("then: an Idea that came back from Done stood at Done", () => {
  const look = { moveAt: 10, sessionAt: 0, running: [] };
  const now = state({
    ideas: [idea("share", "alpha", "build")],
    moves: [move("share", 20, null, "build", { fromDone: true })],
  });
  const share = thenState(now, "alpha", look).ideas[0];
  expect(share?.stageId).toBeNull();
  expect(share?.doneAt).not.toBeNull();
});

test("then: with no look kept, or nothing moved, it is the state itself", () => {
  const now = state({ ideas, moves: [move("share", 5, null, "grill")] });
  expect(thenState(now, "alpha", undefined)).toBe(now);
  expect(thenState(now, "alpha", { moveAt: 5, sessionAt: 0, running: [] })).toBe(now);
});

test("then: an Idea stands on the line of the Flow it was on, though it has left it", () => {
  const look = { moveAt: 10, sessionAt: 0, running: [] };
  const now = state({
    ideas: [
      // Back in the Idea queue, so on no Flow now.
      idea("share", "alpha", null, null, null),
      // Moved across from the Small Flow's review to Grill.
      idea("tour", "alpha", "grill", null, "grill"),
      // Moved along its own Flow: build is on both Grill and Small.
      idea("digest", "alpha", "spec", null, "grill"),
    ],
    moves: [
      move("share", 20, "spec", null),
      move("tour", 21, "review", "grill"),
      move("digest", 22, "build", "spec"),
    ],
  });
  const at = (id: string) =>
    thenState(now, "alpha", look).ideas.find((each) => each.id === id);
  expect(at("share")).toMatchObject({ stageId: "spec", flowId: "grill" });
  expect(at("tour")).toMatchObject({ stageId: "review", flowId: "small" });
  expect(at("digest")).toMatchObject({ stageId: "build", flowId: "grill" });
});

test("then: from the Idea queue it is on no Flow, and at Done on its own Flow's line", () => {
  const look = { moveAt: 10, sessionAt: 0, running: [] };
  const now = state({
    ideas: [idea("share", "alpha", "grill"), idea("tour", "alpha", "build")],
    moves: [
      move("share", 20, null, "grill"),
      move("tour", 21, null, "build", { fromDone: true }),
    ],
  });
  const at = (id: string) =>
    thenState(now, "alpha", look).ideas.find((each) => each.id === id);
  expect(at("share")).toMatchObject({ stageId: null, doneAt: null, flowId: null });
  expect(at("tour")).toMatchObject({ stageId: null, flowId: "grill" });
});

/**
 * What moved in a Workspace since this Device last showed it (ticket 350, design language 3.8 and
 * 3.9). A look records what the Device saw, not the Device's clock: Moves and Sessions carry the
 * Host's time, and the two clocks can differ. Pure, so Home and the tests share it.
 */
import type { AppState, Idea, Move, Session } from "../../src/shared/api.ts";

/** What the Device saw of one Workspace the last time it showed it. */
export interface Look {
  /** The newest Move's time it saw, the Host's; 0 when there was none. */
  moveAt: number;
  /** The newest of its Ideas' Sessions it saw start, the Host's time; 0 when there was none. */
  sessionAt: number;
  /** Its Ideas' Sessions that were still running then. */
  running: string[];
}

/** What moved since a look, counted. */
export interface SinceLook {
  /** Moves that didn't finish their Idea, and those that closed it as not planned. */
  moves: number;
  /** Moves that finished their Idea as planned. */
  done: number;
  /** Sessions that started. */
  started: number;
  /** Sessions that Exited by themselves. */
  exited: number;
  /** Sessions that Stopped by themselves. */
  stopped: number;
}

const NOTHING: SinceLook = { moves: 0, done: 0, started: 0, exited: 0, stopped: 0 };

function ideaIdsOf(state: AppState, workspaceId: string): Set<string> {
  return new Set(
    state.ideas.filter((idea) => idea.workspaceId === workspaceId).map((idea) => idea.id),
  );
}

/** The Workspace's Moves since `look`, oldest first, as the state lists them. */
function movesSince(state: AppState, ideaIds: Set<string>, look: Look): Move[] {
  return state.moves.filter(
    (move) => ideaIds.has(move.ideaId) && move.createdAt > look.moveAt,
  );
}

/**
 * The Workspace's Ideas' Sessions: a Workspace Session (Skills setup) is setting up, not the
 * work, so it isn't news here, as its end isn't in Needs you (ticket 177's grill, question 3).
 */
function sessionsOf(state: AppState, ideaIds: Set<string>): Session[] {
  return state.sessions.filter(
    (session) => session.ideaId !== null && ideaIds.has(session.ideaId),
  );
}

/** What the Device sees of the Workspace in `state`, to keep as its look. */
export function lookAt(state: AppState, workspaceId: string): Look {
  const ideaIds = ideaIdsOf(state, workspaceId);
  const sessions = sessionsOf(state, ideaIds);
  let moveAt = 0;
  for (const move of state.moves)
    if (ideaIds.has(move.ideaId)) moveAt = Math.max(moveAt, move.createdAt);
  return {
    moveAt,
    sessionAt: Math.max(0, ...sessions.map((session) => session.createdAt)),
    running: sessions.filter((session) => session.ending === null).map((s) => s.id),
  };
}

/** What moved in the Workspace since `look`; with no look kept, nothing did. */
export function sinceLook(
  state: AppState,
  workspaceId: string,
  look: Look | undefined,
): SinceLook {
  if (!look) return NOTHING;
  const ideaIds = ideaIdsOf(state, workspaceId);
  const since = { ...NOTHING };
  for (const move of movesSince(state, ideaIds, look)) {
    // An Issue closed as not planned isn't the outcome Done stands for.
    if (move.toDone && !move.notPlanned) since.done += 1;
    else since.moves += 1;
  }
  const wasRunning = new Set(look.running);
  for (const session of sessionsOf(state, ideaIds)) {
    const isNew = session.createdAt > look.sessionAt;
    if (isNew) since.started += 1;
    // Ended by itself since: it was running then, or started since. Closed was on purpose.
    if (!isNew && !wasRunning.has(session.id)) continue;
    if (session.ending?.kind === "exited") since.exited += 1;
    if (session.ending?.kind === "stopped") since.stopped += 1;
  }
  return since;
}

const counted = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * The card's line, "Since you last looked: 2 Moves, 1 Session Exited", or null for nothing. Done,
 * Exited and Stopped are the glossary's words, so they keep their capitals (design language 4).
 */
export function sinceWords(since: SinceLook): string | null {
  const parts = [
    since.moves && counted(since.moves, "Move", "Moves"),
    since.done && counted(since.done, "Idea Done", "Ideas Done"),
    since.started && counted(since.started, "Session started", "Sessions started"),
    since.exited && counted(since.exited, "Session Exited", "Sessions Exited"),
    since.stopped && counted(since.stopped, "Session Stopped", "Sessions Stopped"),
  ].filter((part): part is string => typeof part === "string");
  return parts.length === 0 ? null : `Since you last looked: ${parts.join(", ")}`;
}

/**
 * The state as the look saw the Workspace's Ideas' places: each Idea that Moved since stands
 * where it was before the first of those Moves (the Idea queue, a Stage on its Flow's line, or
 * Done), so the card's picture can glide it from there (ticket 350). `state` itself when nothing moved.
 */
export function thenState(
  state: AppState,
  workspaceId: string,
  look: Look | undefined,
): AppState {
  if (!look) return state;
  const before = new Map<string, Move>();
  // Moves are oldest first, so the first one since the look for an Idea says where it stood.
  for (const move of movesSince(state, ideaIdsOf(state, workspaceId), look))
    if (!before.has(move.ideaId)) before.set(move.ideaId, move);
  if (before.size === 0) return state;
  return {
    ...state,
    ideas: state.ideas.map((idea) => {
      const move = before.get(idea.id);
      return move ? { ...idea, ...placeBefore(state, idea, move) } : idea;
    }),
  };
}

/** Where `idea` stood before `move`: its Stage, Done, and the Flow whose line it was on. */
function placeBefore(
  state: AppState,
  idea: Idea,
  move: Move,
): Pick<Idea, "stageId" | "doneAt" | "flowId"> {
  // Done stays on the line it reached it on; the Move doesn't say which, so the Idea's own.
  if (move.fromDone)
    return { stageId: null, doneAt: move.createdAt, flowId: idea.flowId };
  if (move.fromStageId === null) return { stageId: null, doneAt: null, flowId: null };
  const stageId = move.fromStageId;
  // The Idea's Flow if that Stage is on it, as for a Move along one line; else the first Flow
  // that has the Stage, as a Move across Flows or back to the Idea queue leaves it.
  const own = state.flows.find((flow) => flow.id === idea.flowId);
  const flow = own?.stageIds.includes(stageId)
    ? own
    : state.flows.find((each) => each.stageIds.includes(stageId));
  return { stageId, doneAt: null, flowId: flow?.id ?? null };
}

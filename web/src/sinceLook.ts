/**
 * What moved in a Workspace since this Device last showed it (#350, design language 3.8 and
 * 3.9). A look records what the Device saw, not the Device's clock: Moves and Sessions carry the
 * Host's time, and the two clocks can differ. Pure, so Home and the tests share it.
 */
import type { AppState, Idea, Session } from "../../src/shared/api.ts";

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
  /** Moves that didn't finish their Idea. */
  moves: number;
  /** Moves that finished their Idea. */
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

/**
 * The Workspace's Ideas' Sessions: a Workspace Session (Skills setup) is setting up, not the
 * work, so it isn't news here, as its end isn't in Needs you (#177's grill, question 3).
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
  for (const move of state.moves) {
    if (!ideaIds.has(move.ideaId) || move.createdAt <= look.moveAt) continue;
    if (move.toDone) since.done += 1;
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

/** The card's line, "Since you last looked: 2 Moves, 1 Session exited", or null for nothing. */
export function sinceWords(since: SinceLook): string | null {
  const parts = [
    since.moves && counted(since.moves, "Move", "Moves"),
    since.done && counted(since.done, "Idea done", "Ideas done"),
    since.started && counted(since.started, "Session started", "Sessions started"),
    since.exited && counted(since.exited, "Session exited", "Sessions exited"),
    since.stopped && counted(since.stopped, "Session stopped", "Sessions stopped"),
  ].filter((part): part is string => typeof part === "string");
  return parts.length === 0 ? null : `Since you last looked: ${parts.join(", ")}`;
}

/**
 * The state as the look saw the Workspace's Ideas' places: each Idea that Moved since stands
 * where it was before the first of those Moves (the Idea queue, a Stage, or Done), so the card's
 * picture can glide it from there (#350). `state` itself when nothing moved.
 */
export function thenState(
  state: AppState,
  workspaceId: string,
  look: Look | undefined,
): AppState {
  if (!look) return state;
  const ideaIds = ideaIdsOf(state, workspaceId);
  const before = new Map<string, Pick<Idea, "stageId" | "doneAt">>();
  // Moves are oldest first, so the first one since the look for an Idea says where it stood.
  for (const move of state.moves) {
    if (!ideaIds.has(move.ideaId) || move.createdAt <= look.moveAt) continue;
    if (before.has(move.ideaId)) continue;
    before.set(move.ideaId, {
      stageId: move.fromDone ? null : move.fromStageId,
      doneAt: move.fromDone ? move.createdAt : null,
    });
  }
  if (before.size === 0) return state;
  return {
    ...state,
    ideas: state.ideas.map((idea) => {
      const place = before.get(idea.id);
      return place ? { ...idea, ...place } : idea;
    }),
  };
}

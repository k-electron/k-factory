/**
 * The Workspace a delete has just taken, for Home to draw leaving where it was (ticket 358,
 * Storyboard 15, step 4). Kept in memory only, so a reload never finds one, and only for the
 * arrival at Home that the delete makes: Home forgets it once drawn, and a note older than a few
 * seconds is no longer this arrival's.
 */
import type { AppState } from "../../src/shared/api.ts";

export interface Departure {
  /** The state as it was, with the Workspace, its Ideas and its Sessions in it. */
  state: AppState;
  workspaceId: string;
}

const FRESH_MS = 5000;

let noted: (Departure & { at: number }) | undefined;

/** Notes that `workspaceId` was deleted from `state`, as Home is about to be reached. */
export function noteDeparture(state: AppState, workspaceId: string): void {
  noted = { state, workspaceId, at: Date.now() };
}

/** The delete this arrival at Home comes from, if any. Reading it changes nothing. */
export function departureToDraw(): Departure | undefined {
  if (!noted || Date.now() - noted.at > FRESH_MS) return undefined;
  return { state: noted.state, workspaceId: noted.workspaceId };
}

/** Home has drawn it: no later arrival draws it again. */
export function forgetDeparture(): void {
  noted = undefined;
}

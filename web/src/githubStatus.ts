/** What a Workspace's board says about its last read of GitHub (#88). */
import type { SyncConflict, WorkspaceSync } from "../../src/shared/api.ts";

export interface GithubStatus {
  text: string;
  /** What the line reports: a read, a failed one, or a Workspace with no GitHub repo. */
  kind: "read" | "trouble" | "local";
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long ago `at` was, in the line's own words. */
function ago(at: number, now: number): string {
  const age = now - at;
  if (age < MINUTE) return "just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < 2 * DAY) return `${Math.floor(age / HOUR)} h ago`;
  return `${Math.floor(age / DAY)} days ago`;
}

export function githubStatus(workspace: WorkspaceSync, now: number): GithubStatus {
  if (workspace.localOnly) {
    return {
      text: "No GitHub repo: this Workspace's state stays on your Mac",
      kind: "local",
    };
  }
  if (workspace.syncError) {
    const last =
      workspace.syncedAt === null ? "" : `. Last read ${ago(workspace.syncedAt, now)}`;
    return {
      text: `Couldn't read GitHub: ${workspace.syncError}${last}`,
      kind: "trouble",
    };
  }
  if (workspace.syncedAt === null)
    return { text: "Not read from GitHub yet", kind: "read" };
  return { text: `Read GitHub ${ago(workspace.syncedAt, now)}`, kind: "read" };
}

/**
 * Why the board doesn't follow its Issue's `stage:` labels: one that names no Stage, which
 * waits in the Idea queue, or more than one, given joined by commas, which stays put.
 */
export function unknownStageWords(labels: string): string {
  if (labels.includes(",")) {
    return `Its Issue has more than one stage: label (${labels.split(",").join(", ")}), so the Idea stays where it is`;
  }
  return `Its Issue's label ${labels} names no Stage, so it waits in the Idea queue`;
}

/** An Idea with a change its Issue hasn't got yet (#89): briefly, on its chip. */
export const UNSYNCED = "Not synced yet";

/** The same, in the Idea's sheet. */
export const UNSYNCED_WORDS = "Not synced yet: GitHub gets this change on the next sync";

/** An Idea with a board change a sync didn't apply: briefly, on its chip. */
export const NOT_APPLIED = "A change wasn't applied";

/** What GitHub did first, so the board's change wasn't applied, by field. */
const OVERRULED: Record<SyncConflict["field"], string> = {
  title: "the Issue's title changed on GitHub first",
  notes: "the Issue's body changed on GitHub first",
  place: "the Issue moved on GitHub first",
};

/**
 * Says which board change wasn't applied and why, and, for a title or notes edit, the
 * board's text, which is otherwise gone.
 */
export function conflictWords(conflict: SyncConflict): { text: string; yours?: string } {
  const why = OVERRULED[conflict.field];
  if (conflict.field !== "place") {
    return {
      text: `Your ${conflict.field} edit wasn't applied: ${why}`,
      yours: conflict.board,
    };
  }
  const move =
    conflict.board === "Done"
      ? "Finish"
      : `Move to ${conflict.board === "Idea queue" ? "the Idea queue" : conflict.board}`;
  return { text: `Your ${move} wasn't applied: ${why}` };
}

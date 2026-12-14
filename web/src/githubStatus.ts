/** What a Workspace's board says about its last read of GitHub (#88). */
import type { NotApplied, WorkspaceSync } from "../../src/shared/api.ts";
import { timeWords } from "./ago.ts";

export interface GithubStatus {
  text: string;
  /** What the line reports: a read, a failed one, or a Workspace with no GitHub repo. */
  kind: "read" | "trouble" | "local";
}

export function githubStatus(workspace: WorkspaceSync, now: number): GithubStatus {
  if (workspace.localOnly) {
    return {
      text: "No GitHub repo: this Workspace's state stays on the Host",
      kind: "local",
    };
  }
  if (workspace.syncError) {
    const last =
      workspace.syncedAt === null
        ? ""
        : `. Last read ${timeWords(workspace.syncedAt, now)}`;
    return {
      text: `Couldn't read GitHub: ${workspace.syncError}${last}`,
      kind: "trouble",
    };
  }
  if (workspace.syncedAt === null)
    return { text: "Not read from GitHub yet", kind: "read" };
  return { text: `Read GitHub ${timeWords(workspace.syncedAt, now)}`, kind: "read" };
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
export const NOT_SYNCED_CHIP = "Not synced yet";

/** The same, in the Idea's sheet. */
export const NOT_SYNCED_SHEET =
  "Not synced yet: GitHub gets this change on the next sync";

/** An Idea with a board change a sync didn't apply: briefly, on its chip. */
export const NOT_APPLIED_CHIP = "A change wasn't applied";

/** What GitHub did first, so the board's change wasn't applied, by field. */
const OVERRULED: Record<NotApplied["field"], string> = {
  title: "the Issue's title changed on GitHub first",
  notes: "the Issue's body changed on GitHub first",
  place: "the Issue moved on GitHub first",
};

/** A place as the note on a change GitHub overruled names it: a Stage, the Idea queue or Done. */
export function placeNamed(place: string): string {
  return place === "Idea queue" ? "the Idea queue" : place;
}

/**
 * Says which board change wasn't applied and why, and, for a title or notes edit, the
 * board's text, which is otherwise gone.
 */
export function notAppliedWords(edit: NotApplied): { text: string; yours?: string } {
  const why = OVERRULED[edit.field];
  if (edit.field !== "place") {
    return {
      text: `Your ${edit.field} edit wasn't applied: ${why}`,
      yours: edit.board,
    };
  }
  const move = edit.board === "Done" ? "Finish" : `Move to ${placeNamed(edit.board)}`;
  return { text: `Your ${move} wasn't applied: ${why}` };
}

/** What a Workspace's board says about its last read of GitHub (#88). */
import type { WorkspaceSync } from "../../src/shared/api.ts";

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

/** Why an Idea waits in the queue when its Issue's `stage:` label names no Stage. */
export function unknownStageWords(label: string): string {
  return `Its Issue's label ${label} names no Stage, so it waits in the Idea queue`;
}

/** What a Workspace's board says about its last read of GitHub (#88). */
import type { Workspace } from "../../src/shared/api.ts";

export interface GithubStatus {
  text: string;
  /** Whether the last read failed, so the line reads as a warning. */
  trouble: boolean;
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

export function githubStatus(
  workspace: Pick<Workspace, "syncedAt" | "syncError" | "localOnly">,
  now: number,
): GithubStatus {
  if (workspace.localOnly) {
    return {
      text: "No GitHub repo: this Workspace's state stays on this Mac",
      trouble: false,
    };
  }
  if (workspace.syncError) {
    const last =
      workspace.syncedAt === null ? "" : `. Last read ${ago(workspace.syncedAt, now)}`;
    return { text: `Couldn't read GitHub: ${workspace.syncError}${last}`, trouble: true };
  }
  if (workspace.syncedAt === null)
    return { text: "Not read from GitHub yet", trouble: false };
  return { text: `Read GitHub ${ago(workspace.syncedAt, now)}`, trouble: false };
}

/** Why an Idea waits in the queue when its Issue's `stage:` label names no Stage. */
export function unknownStageWords(label: string): string {
  return `Its Issue's label ${label} names no Stage, so it waits in the Idea queue`;
}

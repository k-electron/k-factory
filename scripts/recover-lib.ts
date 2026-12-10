/**
 * `k-factory recover` (#153, ADR 0026): what to paste on the Host when the page is down.
 */

/** The Idea's conversations and rescue command, per Workspace, read from the database. */
export function recoveryReport(_dataDir: string): string {
  return "";
}

/** Saves the Idea's Workspace folder's unsaved work to a rescue branch; returns the branch. */
export async function rescueIdea(_dataDir: string, _ideaId: string): Promise<string> {
  throw new Error("not built yet");
}

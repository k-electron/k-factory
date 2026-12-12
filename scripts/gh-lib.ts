// Why `gh` didn't answer (ticket 313), from the error `execFileSync("gh", …)` threw, so a
// script can say it in a line and exit with a stated code instead of a stack trace.

/** What kept gh from answering. */
export type GhProblem = "missing" | "signed-out" | "network" | "not-found" | "other";

export interface GhFailure {
  problem: GhProblem;
  /** A line that says what went wrong, to print after the script's name. */
  reason: string;
}

/** Reads a failed gh call: no gh to run, not signed in, no network, a 404, or anything else. */
export function ghFailure(error: unknown): GhFailure {
  const { code, stderr } = (error ?? {}) as { code?: string; stderr?: string | Buffer };
  if (code === "ENOENT")
    return {
      problem: "missing",
      reason: "gh, the GitHub CLI, isn't installed or isn't on PATH",
    };
  const said = String(stderr ?? "").trim();
  const first = said.split("\n")[0] ?? "";
  if (/gh auth login|HTTP 401/.test(said))
    return {
      problem: "signed-out",
      reason: "gh isn't signed in to GitHub: run gh auth login",
    };
  if (/error connecting to|dial tcp|could not resolve host|i\/o timeout/i.test(said))
    return { problem: "network", reason: `couldn't reach GitHub: ${first}` };
  if (/HTTP 404/.test(said))
    return { problem: "not-found", reason: `gh failed: ${first}` };
  return {
    problem: "other",
    reason: `gh failed: ${first || (error instanceof Error ? error.message : String(error))}`,
  };
}

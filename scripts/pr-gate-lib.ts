// The verdict of `pnpm pr:gate <PR>` (ticket 313, ADR 0051): whether a pull request's head
// commit passed GitHub CI and OSV-Scanner, the merge gate. `pr-gate.ts` polls GitHub; this
// decides, so it is tested on made-up runs (test/pr-gate.test.ts).

/** A workflow run as GitHub's REST API lists it, with the fields the gate reads. */
export interface WorkflowRun {
  id: number;
  name: string;
  /** The workflow's file, `.github/workflows/ci.yml`. */
  path: string;
  event: string;
  head_sha: string;
  status: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
}

/** The workflows whose runs on a PR's head commit gate its merge. */
export const GATE_WORKFLOWS = [
  ".github/workflows/ci.yml",
  ".github/workflows/osv-scanner.yml",
] as const;

const NAMES: Record<(typeof GATE_WORKFLOWS)[number], string> = {
  ".github/workflows/ci.yml": "CI",
  ".github/workflows/osv-scanner.yml": "OSV-Scanner",
};

export interface GateVerdict {
  /** `fail` as soon as either failed or was cancelled; `running` while either hasn't ended. */
  state: "pass" | "fail" | "running" | "none";
  /** One line per workflow: its name, its state and its link. */
  lines: string[];
}

/** The gate's verdict on commit `sha`, from the runs GitHub lists for it. */
export function gateVerdict(runs: WorkflowRun[], sha: string): GateVerdict {
  const states = GATE_WORKFLOWS.map((path) => {
    const latest = runs
      .filter(
        (run) =>
          run.path === path && run.event === "pull_request" && run.head_sha === sha,
      )
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id)
      .at(-1);
    if (!latest)
      return {
        state: "none" as const,
        line: `${NAMES[path]}: no run from the pull request on ${sha.slice(0, 7)}`,
      };
    const ended = latest.status === "completed";
    const outcome = ended ? (latest.conclusion ?? "unknown") : latest.status;
    return {
      state: !ended
        ? ("running" as const)
        : outcome === "success"
          ? ("pass" as const)
          : ("fail" as const),
      line: `${latest.name}: ${outcome} (${latest.html_url})`,
    };
  });
  const all = states.map((each) => each.state);
  const state = all.includes("fail")
    ? "fail"
    : all.includes("running")
      ? "running"
      : all.includes("none")
        ? "none"
        : "pass";
  return { state, lines: states.map((each) => each.line) };
}

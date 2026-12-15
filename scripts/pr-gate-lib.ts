// The verdict of `pnpm pr:gate <PR>` (ticket 313, ADR 0051): whether a pull request's head
// commit passed GitHub CI and OSV-Scanner, the merge gate. `pr-gate.ts` polls GitHub; this
// decides, so it is tested on made-up runs (test/pr-gate.test.ts).

import { ghFailure } from "./script-lib.ts";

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

/** A job of a workflow run, as GitHub's REST API lists it, with the fields the gate reads. */
export interface WorkflowJob {
  name: string;
  conclusion: string | null;
  /** The runner it ran on: empty or null when GitHub never gave it one (ticket 608). */
  runner_name?: string | null;
}

/**
 * The jobs GitHub cancelled before any runner took them: a hosted macOS job can wait in GitHub's
 * queue and be dropped with no step run (ticket 608). The run still fails; the gate says why.
 */
function noRunner(jobs: WorkflowJob[]): WorkflowJob[] {
  return jobs.filter(
    (job) =>
      job.conclusion === "cancelled" &&
      (job.runner_name === "" || job.runner_name === null),
  );
}

/**
 * CI's own verdict job, and the jobs that never block a merge (`ci.yml`: "`check` passes when
 * the plan ran and no other job but `iphone` failed"). GitHub marks a run cancelled when an
 * iPhone shard hits its time limit, even with `continue-on-error` (ticket 603).
 */
const CI_PATH = ".github/workflows/ci.yml";
const CI_VERDICT_JOB = "check";
const nonBlocking = (job: WorkflowJob) => /^iphone \(/.test(job.name);

/**
 * The non-blocking jobs that kept a finished CI run from a success, when they alone did and its
 * `check` job passed; else undefined, and the run's own conclusion stands.
 */
function onlyNonBlockingMissed(jobs: WorkflowJob[]): WorkflowJob[] | undefined {
  const missed = jobs.filter(
    (job) => job.conclusion !== "success" && job.conclusion !== "skipped",
  );
  const verdict = jobs.find((job) => job.name === CI_VERDICT_JOB);
  if (verdict?.conclusion !== "success") return undefined;
  if (missed.length === 0 || !missed.every(nonBlocking)) return undefined;
  return missed;
}

/** The workflows whose runs on a PR's head commit gate its merge: each one's file, and its name. */
export const GATE_WORKFLOWS: Record<string, string> = {
  ".github/workflows/ci.yml": "CI",
  ".github/workflows/osv-scanner.yml": "OSV-Scanner",
};

type GateState = "pass" | "fail" | "running" | "none";

/** The order in which one workflow's state decides the gate's: the first that either is in. */
const PRECEDENCE: GateState[] = ["fail", "none", "running", "pass"];

function overall(states: GateState[]): GateState {
  return PRECEDENCE.find((state) => states.includes(state)) ?? "pass";
}

/** One run's state: still going, passed, or ended in anything but success. */
function runState(run: WorkflowRun): GateState {
  if (run.status !== "completed") return "running";
  return run.conclusion === "success" ? "pass" : "fail";
}

export interface GateVerdict {
  /**
   * `fail` as soon as either ended in anything but success; else `none` while either has no
   * run, even if the other still runs; else `running` while either hasn't ended.
   */
  state: GateState;
  /** The names of the workflows with no run on the commit from the pull request. */
  missing: string[];
  /** The workflows whose run ended in anything but success, with that conclusion. */
  failed: { name: string; conclusion: string }[];
  /** One line per workflow: its name, its state and its link. */
  lines: string[];
}

/**
 * The gate's verdict on commit `sha`, from the runs GitHub lists for it, and, for a finished CI
 * run that didn't succeed, its jobs (ticket 603).
 */
export function gateVerdict(
  runs: WorkflowRun[],
  sha: string,
  jobs: (run: WorkflowRun) => WorkflowJob[] = () => [],
): GateVerdict {
  const states = Object.entries(GATE_WORKFLOWS).map(([path, name]) => {
    const latest = runs
      .filter(
        (run) =>
          run.path === path && run.event === "pull_request" && run.head_sha === sha,
      )
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id)
      .at(-1);
    if (!latest)
      return {
        name,
        state: "none" as GateState,
        outcome: "none",
        line: `${name}: no run from the pull request on ${sha.slice(0, 7)}`,
      };
    const outcome =
      latest.status === "completed" ? (latest.conclusion ?? "unknown") : latest.status;
    const missed =
      path === CI_PATH && runState(latest) === "fail"
        ? onlyNonBlockingMissed(jobs(latest))
        : undefined;
    const unrun =
      path === CI_PATH && runState(latest) === "fail" && !missed
        ? noRunner(jobs(latest))
        : [];
    if (unrun.length > 0)
      return {
        name,
        outcome,
        state: "fail" as GateState,
        line: `${latest.name}: ${outcome}; ${unrun
          .map((job) => job.name)
          .join(
            ", ",
          )} got no runner, so GitHub cancelled it before it started: GitHub's queue, not the change (ticket 608) (${latest.html_url})`,
      };
    if (missed)
      return {
        name,
        outcome: "success",
        state: "pass" as GateState,
        line: `${latest.name}: success but for the non-blocking ${missed
          .map((job) => `${job.name} ${job.conclusion ?? "unknown"}`)
          .join(", ")} (${latest.html_url})`,
      };
    return {
      name,
      outcome,
      state: runState(latest),
      line: `${latest.name}: ${outcome} (${latest.html_url})`,
    };
  });
  return {
    state: overall(states.map((each) => each.state)),
    missing: states.filter((each) => each.state === "none").map((each) => each.name),
    failed: states
      .filter((each) => each.state === "fail")
      .map((each) => ({ name: each.name, conclusion: each.outcome })),
    lines: states.map((each) => each.line),
  };
}

/** What the gate's wait needs from GitHub and the clock; `pr-gate.ts` gives it the real ones. */
export interface GateIo {
  /** The pull request's head commit, as GitHub has it now. */
  head(): string;
  /** The runs GitHub lists for commit `sha` from the pull request. */
  runs(sha: string): WorkflowRun[];
  /** The jobs of run `runId`, asked only of a finished CI run that didn't succeed (ticket 603). */
  jobs(runId: number): WorkflowJob[];
  now(): number;
  sleep(ms: number): Promise<void>;
  log(line: string): void;
}

/** How the gate ends: its exit code and, when it didn't pass, why. */
export interface GateExit {
  code: number;
  message?: string;
}

export const POLL_MS = 30_000;
export const WAIT_MS = 30 * 60_000;
/** How long a run may take to show up after a push before the gate says there is none. */
export const NO_RUN_MS = 2 * 60_000;

/**
 * Waits for PR `pr`'s verdict on its head commit, polling every 30 s for 30 minutes at most. Each
 * poll reads the head again: a PR that moved on ends the wait, so a commit that is no longer
 * the head never passes.
 */
export async function waitForGate(pr: number, io: GateIo): Promise<GateExit> {
  try {
    return await poll(pr, io);
  } catch (error) {
    // gh's errors become a stated exit and a line; anything else is a bug, and throws.
    if (!(error instanceof Error && ("status" in error || "code" in error))) throw error;
    const { problem, reason } = ghFailure(error);
    if (problem === "not-found")
      return {
        code: 4,
        message: `no pull request #${pr} in this checkout's GitHub repository`,
      };
    return { code: 3, message: reason };
  }
}

async function poll(pr: number, io: GateIo): Promise<GateExit> {
  const sha = io.head();
  io.log(`pr:gate: PR #${pr} at ${sha.slice(0, 7)}`);
  const started = io.now();
  let shown = "";
  for (;;) {
    const verdict = gateVerdict(io.runs(sha), sha, (run) => io.jobs(run.id));
    // Read after the runs, so a verdict is only ever acted on while its commit is still the head.
    const head = io.head();
    if (head !== sha)
      return {
        code: 1,
        message: `PR #${pr} moved on from ${sha.slice(0, 7)} to ${head.slice(0, 7)} while the gate waited; run pnpm pr:gate ${pr} again for its new head`,
      };
    const report = verdict.lines.join("\n");
    if (report !== shown) io.log(report);
    shown = report;
    const waited = io.now() - started;
    if (verdict.state === "pass") return { code: 0 };
    if (verdict.state === "fail")
      return {
        code: 1,
        message: verdict.failed
          .map((each) => `${each.name} did not succeed (${each.conclusion})`)
          .join("; "),
      };
    if (verdict.state === "none" && waited >= NO_RUN_MS)
      return {
        code: 2,
        message: `${verdict.missing.join(" and ")} ${verdict.missing.length > 1 ? "have" : "has"} no run from the pull request on ${sha.slice(0, 7)} after 2 minutes; a PR opened before GitHub CI ran on pull requests needs a push to start one`,
      };
    if (waited >= WAIT_MS) return { code: 2, message: "still running after 30 minutes" };
    await io.sleep(POLL_MS);
  }
}

// `pnpm pr:gate <PR>` (ticket 313, ADR 0051): waits for pull request <PR>'s CI and OSV-Scanner
// runs on its head commit, prints each verdict and link, and exits 0 only when both passed.
// Exit 1: a run did not succeed, or the PR moved on. Exit 2: no run came, or the wait
// ran out. Exit 3: gh couldn't ask GitHub. Exit 4: a bad argument or no such PR. It starts
// nothing and posts nothing: the runs show on the PR. Needs `gh`, signed in. The wait itself is
// `waitForGate` in pr-gate-lib.ts, tested on a made-up GitHub.
import { resolve } from "node:path";
import { type WorkflowJob, type WorkflowRun, waitForGate } from "./pr-gate-lib.ts";
import { fail, gh } from "./script-lib.ts";

const root = resolve(import.meta.dirname, "..");

const pr = Number(process.argv[2]);
if (!(Number.isInteger(pr) && pr > 0))
  fail(
    "pr:gate",
    `usage: pnpm pr:gate <PR>, a pull request number, not "${process.argv[2] ?? ""}"`,
    4,
  );

const api = <T>(path: string, jq: string): T =>
  JSON.parse(gh(root, ["api", `repos/{owner}/{repo}/${path}`, "--jq", jq]));

const end = await waitForGate(pr, {
  head: () => api<string>(`pulls/${pr}`, ".head.sha | tojson"),
  runs: (sha) =>
    api<WorkflowRun[]>(
      `actions/runs?event=pull_request&head_sha=${sha}&per_page=50`,
      ".workflow_runs | tojson",
    ),
  jobs: (runId) =>
    api<WorkflowJob[]>(
      `actions/runs/${runId}/jobs?per_page=100`,
      "[.jobs[] | {name, conclusion, runner_name}] | tojson",
    ),
  now: () => Date.now(),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
  log: (line) => console.log(line),
});
if (end.message) fail("pr:gate", end.message, end.code);
process.exit(end.code);

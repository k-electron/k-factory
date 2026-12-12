// `pnpm pr:gate <PR>` (ticket 313, ADR 0051): waits for pull request <PR>'s CI and OSV-Scanner
// runs on its head commit, prints each verdict and link, and exits 0 only when both passed.
// Exit 1: a run failed or was cancelled, or the PR moved on. Exit 2: no run came, or the wait
// ran out. Exit 3: gh couldn't ask GitHub. Exit 4: a bad argument or no such PR. It starts
// nothing and posts nothing: the runs show on the PR. Needs `gh`, signed in. The wait itself is
// `waitForGate` in pr-gate-lib.ts, tested on a made-up GitHub.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { type WorkflowRun, waitForGate } from "./pr-gate-lib.ts";

const root = resolve(import.meta.dirname, "..");

function fail(message: string, code = 2): never {
  console.error(`pr:gate: ${message}`);
  process.exit(code);
}

const pr = Number(process.argv[2]);
if (!(Number.isInteger(pr) && pr > 0))
  fail(
    `usage: pnpm pr:gate <PR>, a pull request number, not "${process.argv[2] ?? ""}"`,
    4,
  );

// gh fills {owner}/{repo} in from this checkout's remote.
const gh = <T>(path: string, jq: string): T =>
  JSON.parse(
    execFileSync("gh", ["api", `repos/{owner}/{repo}/${path}`, "--jq", jq], {
      cwd: root,
      encoding: "utf8",
    }),
  );

const end = await waitForGate(pr, {
  head: () => gh<string>(`pulls/${pr}`, ".head.sha | tojson"),
  runs: (sha) =>
    gh<WorkflowRun[]>(
      `actions/runs?event=pull_request&head_sha=${sha}&per_page=50`,
      ".workflow_runs | tojson",
    ),
  now: () => Date.now(),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
  log: (line) => console.log(line),
});
if (end.message) fail(end.message, end.code);
process.exit(end.code);

// `pnpm pr:gate <PR>` (ticket 313, ADR 0051): waits for pull request <PR>'s CI and OSV-Scanner
// runs on its head commit, prints each verdict and link, and exits 0 only when both passed.
// Exit 1: a run failed or was cancelled. Exit 2: no run came, or the wait ran out. It starts
// nothing and posts nothing: the runs show on the PR. Needs `gh`, signed in.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { gateVerdict, type WorkflowRun } from "./pr-gate-lib.ts";

const POLL_MS = 30_000;
const WAIT_MS = 30 * 60_000;
/** How long a run may take to show up after a push before the gate says there is none. */
const NO_RUN_MS = 2 * 60_000;

const root = resolve(import.meta.dirname, "..");

function fail(message: string, code = 2): never {
  console.error(`pr:gate: ${message}`);
  process.exit(code);
}

const pr = Number(process.argv[2]);
if (!(Number.isInteger(pr) && pr > 0))
  fail(`usage: pnpm pr:gate <PR>, a pull request number, not "${process.argv[2] ?? ""}"`);

// gh fills {owner}/{repo} in from this checkout's remote.
const gh = <T>(path: string, jq: string): T =>
  JSON.parse(
    execFileSync("gh", ["api", `repos/{owner}/{repo}/${path}`, "--jq", jq], {
      cwd: root,
      encoding: "utf8",
    }),
  );

const sha = gh<string>(`pulls/${pr}`, ".head.sha | tojson");
console.log(`pr:gate: PR #${pr} at ${sha.slice(0, 7)}`);

const started = Date.now();
let shown = "";
for (;;) {
  const runs = gh<WorkflowRun[]>(
    `actions/runs?event=pull_request&head_sha=${sha}&per_page=50`,
    ".workflow_runs | tojson",
  );
  const verdict = gateVerdict(runs, sha);
  const report = verdict.lines.join("\n");
  if (report !== shown) console.log(report);
  shown = report;
  const waited = Date.now() - started;
  if (verdict.state === "pass") process.exit(0);
  if (verdict.state === "fail") fail("a run failed or was cancelled", 1);
  if (verdict.state === "none" && waited >= NO_RUN_MS)
    fail(
      "no run from the pull request on its head commit; a PR opened before GitHub CI ran on pull requests needs a push to start one",
    );
  if (waited >= WAIT_MS) fail("still running after 30 minutes");
  await new Promise((done) => setTimeout(done, POLL_MS));
}

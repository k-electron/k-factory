// `pnpm ci:local [--comment <PR>]` (ticket 250): runs what the CI and OSV-Scanner workflows run,
// on this checkout as it is, and exits non-zero when any step fails. With `--comment <PR>` it
// also posts the result on that pull request, but only from a clean checkout on the PR's head
// commit, so the result stands for that commit. GitHub CI is the merge gate (ADR 0051). Needs
// `scripts/bootstrap.sh` (for OSV-Scanner) and `pnpm test:e2e:install` once.
import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { gitEnv } from "../src/server/git-env.ts";
import {
  type CiStep,
  checkOsvScanner,
  ciComment,
  ciSteps,
  commentRefusal,
  duration,
  pinnedOsvScanner,
  runCiLocal,
} from "./ci-local-lib.ts";
import { fail as failWith, gh, ghFailure } from "./script-lib.ts";

const root = resolve(import.meta.dirname, "..");
// GitHub sets CI=true for its runs: Playwright and Vitest then refuse a `.only` left in a test.
// The GIT_* variables go, so the suite's own git commands act on their temporary folders.
const env = gitEnv({ CI: "true", FORCE_COLOR: "0" });

const fail = (message: string): never => failWith("ci:local", message, 2);

const { values } = parseArgs({ options: { comment: { type: "string" } } });
const pr = values.comment === undefined ? undefined : Number(values.comment);
if (pr !== undefined && !(Number.isInteger(pr) && pr > 0))
  fail(`--comment takes a pull request number, not "${values.comment}"`);

const read = (command: string, args: string[]) =>
  execFileSync(command, args, { cwd: root, env, encoding: "utf8" }).trim();

/** What `gh api` printed, or a stop that says why gh couldn't answer. */
function api(args: string[], doing: string): string {
  try {
    return gh(root, ["api", ...args]);
  } catch (error) {
    return fail(`${doing}: ${ghFailure(error).reason}`);
  }
}

/** Refuses (exits) unless the result can stand for PR `number`'s head commit. */
function checkCommentable(number: number): string {
  const head = read("git", ["rev-parse", "HEAD"]);
  const dirty = read("git", ["status", "--porcelain"]) !== "";
  const prHead = api(
    [`repos/{owner}/{repo}/pulls/${number}`, "--jq", ".head.sha"],
    `not posting on PR #${number}`,
  );
  const refusal = commentRefusal({ pr: number, dirty, head, prHead });
  if (refusal) fail(`not posting on PR #${number}: ${refusal}`);
  return head;
}

const pin = pinnedOsvScanner(
  readFileSync(join(root, "scripts", "osv-scanner.sha256"), "utf8"),
  process.platform,
  process.arch,
);
const osvScanner = join(root, ".runtime", `osv-scanner-v${pin.version}`, "osv-scanner");

/** Runs one step with its output shown as it comes and kept for the counts. */
async function exec(step: CiStep): Promise<{ ok: boolean; output: string }> {
  // Throwing here fails the step, with this reason as its output.
  if (step.name === "osv") checkOsvScanner(osvScanner, pin.sha256);
  console.log(`\nci:local: ${step.name}: ${[step.command, ...step.args].join(" ")}`);
  return new Promise((done, failed) => {
    const child = spawn(step.command, step.args, {
      cwd: root,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk;
      process.stdout.write(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      output += chunk;
      process.stderr.write(chunk);
    });
    child.on("error", failed);
    child.on("close", (code) => done({ ok: code === 0, output }));
  });
}

const startHead = pr === undefined ? undefined : checkCommentable(pr);
const report = await runCiLocal(ciSteps(osvScanner), exec, () => performance.now());

console.log("\nci:local:");
for (const step of report.steps)
  console.log(
    `  ${step.passed ? "passed" : "FAILED"}  ${step.name} (${duration(step.ms)})`,
  );
console.log(`ci:local: ${report.passed ? "passed" : "failed"} in ${duration(report.ms)}`);

if (pr !== undefined) {
  // Again after the run: a commit or an edit made meanwhile would change what was tested.
  const head = checkCommentable(pr);
  if (head !== startHead) fail(`not posting on PR #${pr}: HEAD moved during the run`);
  const body = ciComment(head, report, `${process.platform} ${process.arch}`);
  const url = api(
    [
      `repos/{owner}/{repo}/issues/${pr}/comments`,
      "-f",
      `body=${body}`,
      "--jq",
      ".html_url",
    ],
    `not posted on PR #${pr}`,
  );
  console.log(`ci:local: posted on PR #${pr}: ${url}`);
}

process.exitCode = report.passed ? 0 : 1;

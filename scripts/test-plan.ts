// The blast-radius plan, run (tickets 311 and 312, ADR 0051): which checks a change needs, from
// the files it touches (`test-plan-lib.ts` holds the rules).
//
//   node scripts/test-plan.ts --run [--head <commit>]          `pnpm check:changed`, the
//                                                                pre-push check: runs the plan
//                                                                here, in a local slot
//   node scripts/test-plan.ts --github                          CI's plan job: the job outputs
//                                                                and the run's summary
//   node scripts/test-plan.ts --github --suite unit --shard 1/2 CI's unit, e2e or iphone job:
//                                                                runs that suite's part of the
//                                                                plan
//
// On a pull request the change is the merge commit GitHub checks out against its first parent:
// exactly what the PR changes on today's `main`. Every other run (on `main`, by hand, weekly)
// checks everything. Locally the change is the commit's own since its merge base with
// `origin/main` (a stale `origin/main` only widens it); the checks run on the checkout's files,
// lint always, and of the browser specs only those the change touched: every spec is GitHub's.
// If the diff can't be read, everything runs.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { takeSlot } from "./local-slot.ts";
import {
  everything,
  githubOutputs,
  localRun,
  localSummary,
  type Plan,
  planSummary,
  type Selection,
  suiteCommand,
  type TestSources,
  testPlan,
} from "./test-plan-lib.ts";

const root = resolve(import.meta.dirname, "..");

function fail(message: string): never {
  console.error(`test-plan: ${message}`);
  process.exit(2);
}

/** Every unit test and every browser spec or helper, with its text. */
function testSources(): TestSources {
  const read = (dir: string, kind: RegExp) =>
    Object.fromEntries(
      readdirSync(join(root, dir))
        .filter((name) => kind.test(name))
        .map((name) => [`${dir}/${name}`, readFileSync(join(root, dir, name), "utf8")]),
    );
  return { unit: read("test", /\.test\.ts$/), e2e: read("e2e", /\.ts$/) };
}

/** The files `head` changes since `base`, a rename as both paths; null if git can't say. */
function changedFiles(base: string, head: string): string[] | null {
  try {
    return execFileSync("git", ["diff", "--name-only", "--no-renames", base, head], {
      cwd: root,
      encoding: "utf8",
    })
      .split("\n")
      .filter(Boolean);
  } catch {
    return null;
  }
}

function githubPlan(): Plan {
  const event = process.env.GITHUB_EVENT_NAME ?? "";
  if (event !== "pull_request")
    return everything(`a ${event || "non-PR"} run checks everything`);
  const changed = changedFiles("HEAD^1", "HEAD");
  // The checkout is the change's head, so a changed file that isn't here was deleted.
  const deleted = (changed ?? []).filter((file) => !existsSync(join(root, file)));
  return testPlan(changed, testSources(), deleted);
}

/** The plan for what `head` changes since its merge base with `origin/main`. */
function localPlan(head: string): Plan {
  let base: string;
  try {
    base = execFileSync("git", ["merge-base", "origin/main", head], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return everything(`${head} has no merge base with origin/main, so everything runs`);
  }
  return testPlan(changedFiles(base, head), testSources(), deletedFiles(base, head));
}

/** The files `head` deletes since `base`; none if git can't say, since the diff then fails. */
function deletedFiles(base: string, head: string): string[] {
  try {
    return execFileSync(
      "git",
      ["diff", "--name-only", "--no-renames", "--diff-filter=D", base, head],
      { cwd: root, encoding: "utf8" },
    )
      .split("\n")
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** The selection without files the change deleted, which no runner can be given. */
function present(selection: Selection): Selection {
  if (selection.kind !== "some") return selection;
  const files = selection.files.filter((file) => existsSync(join(root, file)));
  return files.length > 0 ? { kind: "some", files } : { kind: "none" };
}

/** Runs the plan for `head` here, in a local slot; exits with the first failing step's code. */
async function runLocally(head: string): Promise<never> {
  const plan = localPlan(head);
  const run = localRun({
    ...plan,
    unit: present(plan.unit),
    e2e: present(plan.e2e),
    iphone: present(plan.iphone),
  });
  console.log(planSummary(plan));
  console.log(localSummary(run));
  const slot = await takeSlot({
    onWait: (line) => console.log(`check:changed: ${line}`),
  });
  let status = 0;
  for (const step of run.steps) {
    console.log(`\ncheck:changed: ${step.command.join(" ")}`);
    const [program = "pnpm", ...args] = step.command;
    const ran = spawnSync(program, args, { cwd: root, stdio: "inherit" });
    if (ran.status !== 0) {
      console.error(`check:changed: ${step.name} failed`);
      status = ran.status ?? 1;
      break;
    }
  }
  slot.release();
  process.exit(status);
}

const { values } = parseArgs({
  options: {
    github: { type: "boolean", default: false },
    run: { type: "boolean", default: false },
    head: { type: "string", default: "HEAD" },
    suite: { type: "string" },
    shard: { type: "string", default: "1/1" },
  },
});
if (values.run) await runLocally(values.head);
if (!values.github)
  fail(
    "usage: test-plan.ts --github [--suite unit|e2e|iphone --shard k/n] | --run [--head <commit>]",
  );
const plan = githubPlan();

if (values.suite === undefined) {
  const summary = planSummary(plan);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      Object.entries(githubOutputs(plan))
        .map(([key, value]) => `${key}=${value}\n`)
        .join(""),
    );
  process.exit(0);
}

const suite = values.suite;
if (suite !== "unit" && suite !== "e2e" && suite !== "iphone")
  fail(`--suite is unit, e2e or iphone, not "${suite}"`);
if (!/^\d+\/\d+$/.test(values.shard)) fail(`--shard is k/n, not "${values.shard}"`);
const command = suiteCommand(
  { ...plan, [suite]: present(plan[suite]) },
  suite,
  values.shard,
);
if (!command) {
  console.log(`test-plan: the change needs no ${suite} tests`);
  process.exit(0);
}
console.log(`test-plan: ${command.join(" ")}`);
const [program = "pnpm", ...args] = command;
const ran = spawnSync(program, args, { cwd: root, stdio: "inherit" });
process.exit(ran.status ?? 1);

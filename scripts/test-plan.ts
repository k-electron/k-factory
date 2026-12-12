// The blast-radius plan, run (ticket 311, ADR 0051): which checks a change needs, from the
// files it touches (`test-plan-lib.ts` holds the rules).
//
//   node scripts/test-plan.ts --github                          CI's plan job: the job outputs
//                                                                and the run's summary
//   node scripts/test-plan.ts --github --suite unit --shard 1/2 CI's unit or e2e job: runs that
//                                                                suite's part of the plan
//
// On a pull request the change is the merge commit GitHub checks out against its first parent:
// exactly what the PR changes on today's `main`. Every other run (on `main`, by hand, weekly)
// checks everything. If the diff can't be read, everything runs.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  everything,
  githubOutputs,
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

/** The selection without files the change deleted, which no runner can be given. */
function present(selection: Selection): Selection {
  if (selection.kind !== "some") return selection;
  const files = selection.files.filter((file) => existsSync(join(root, file)));
  return files.length > 0 ? { kind: "some", files } : { kind: "none" };
}

const { values } = parseArgs({
  options: {
    github: { type: "boolean", default: false },
    suite: { type: "string" },
    shard: { type: "string", default: "1/1" },
  },
});
if (!values.github) fail("usage: test-plan.ts --github [--suite unit|e2e --shard k/n]");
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
if (suite !== "unit" && suite !== "e2e") fail(`--suite is unit or e2e, not "${suite}"`);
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

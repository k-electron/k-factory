// What `pnpm ci:local` runs and what it reports (ticket 250). While GitHub Actions is off, this
// runs what .github/workflows/ci.yml and osv-scanner.yml ran, and its result on a PR's head
// commit is the merge gate (CONTRIBUTING.md). `ci-local.ts` gives it the real processes; this
// decides the steps, the verdict and the PR comment, so it is tested on any machine
// (test/ci-local.test.ts).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";

export interface CiStep {
  name: string;
  command: string;
  args: string[];
}

export interface StepResult extends CiStep {
  passed: boolean;
  ms: number;
  output: string;
  /** Test counts by outcome (passed, failed, skipped, flaky…), for the unit and e2e steps. */
  tests?: Record<string, number>;
}

export interface CiReport {
  passed: boolean;
  ms: number;
  steps: StepResult[];
}

/** The scanner's arguments: the `scan-args` of osv-scanner.yml. */
export const OSV_SCAN_ARGS = ["--lockfile=pnpm-lock.yaml"];

/**
 * The steps, in order. The workflows' checks, run whole instead of in CI's shards (the shards
 * only split the suites over parallel jobs), plus CI's frozen install as a lockfile check that
 * leaves node_modules as it is.
 */
export function ciSteps(osvScanner: string): CiStep[] {
  return [
    {
      name: "lockfile",
      command: "pnpm",
      args: ["install", "--frozen-lockfile", "--lockfile-only"],
    },
    { name: "lint", command: "pnpm", args: ["lint"] },
    { name: "typecheck", command: "pnpm", args: ["typecheck"] },
    { name: "unit", command: "pnpm", args: ["test"] },
    { name: "e2e", command: "pnpm", args: ["test:e2e"] },
    { name: "osv", command: osvScanner, args: OSV_SCAN_ARGS },
  ];
}

/** Vitest's summary line: `Tests  418 passed | 3 skipped (421)`. */
function vitestCounts(output: string): Record<string, number> | undefined {
  const line = output.match(/^\s*Tests\s+(.+?)\s+\(\d+\)\s*$/m)?.[1];
  if (!line) return undefined;
  return Object.fromEntries(
    line.split("|").flatMap((part) => {
      const [, count, outcome] = part.trim().match(/^(\d+) (.+)$/) ?? [];
      return count && outcome ? [[outcome, Number(count)]] : [];
    }),
  );
}

/** Playwright's summary lines: `  2 failed`, `  14 skipped`, `  104 passed (2.3m)`. */
function playwrightCounts(output: string): Record<string, number> | undefined {
  const lines = output.matchAll(
    /^ {2}(\d+) (passed|failed|flaky|skipped|interrupted|did not run)\b/gm,
  );
  const counts = Object.fromEntries(
    [...lines].map(([, count, outcome]) => [outcome, Number(count)]),
  );
  return Object.keys(counts).length > 0 ? counts : undefined;
}

const COUNTS: Record<string, (output: string) => Record<string, number> | undefined> = {
  unit: vitestCounts,
  e2e: playwrightCounts,
};

/** The output without its colour codes: a runner may colour it even when told not to. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching the escape is the point.
const plain = (output: string) => output.replace(/\u001b\[[0-9;]*m/g, "");

/**
 * Runs every step, even after one fails, as CI's jobs all ran: the run passes only when each
 * step does. A step that can't start (`exec` throws) fails with the reason as its output.
 */
export async function runCiLocal(
  steps: CiStep[],
  exec: (step: CiStep) => Promise<{ ok: boolean; output: string }>,
  now: () => number,
): Promise<CiReport> {
  const start = now();
  const results: StepResult[] = [];
  for (const step of steps) {
    const began = now();
    const { ok, output } = await exec(step).catch((error: unknown) => ({
      ok: false,
      output: error instanceof Error ? error.message : String(error),
    }));
    const tests = COUNTS[step.name]?.(plain(output));
    results.push({
      ...step,
      passed: ok,
      ms: now() - began,
      output,
      ...(tests ? { tests } : {}),
    });
  }
  return {
    passed: results.every((result) => result.passed),
    ms: now() - start,
    steps: results,
  };
}

export function duration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

const countWords = (tests: Record<string, number>) =>
  Object.entries(tests)
    .map(([outcome, count]) => `${count} ${outcome}`)
    .join(", ");

const TEST_LABELS: Record<string, string> = { unit: "Unit tests", e2e: "Browser tests" };

/** The PR comment: the commit, each step's result and time, and the test counts. */
export function ciComment(sha: string, report: CiReport, machine: string): string {
  const verdict = report.passed ? "passed" : "failed";
  const rows = report.steps.map((step) => {
    const command = [basename(step.command), ...step.args].join(" ");
    const result = step.passed ? "passed" : "**failed**";
    return `| ${step.name} | \`${command}\` | ${result} | ${duration(step.ms)} |`;
  });
  const counts = report.steps.flatMap((step) =>
    step.tests
      ? [`${TEST_LABELS[step.name] ?? step.name}: ${countWords(step.tests)}.`]
      : [],
  );
  return [
    `### \`pnpm ci:local\` ${verdict} on ${sha}`,
    "",
    "| Step | Command | Result | Time |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
    ...(counts.length > 0 ? [counts.join(" "), ""] : []),
    `Ran on ${machine} in ${duration(report.ms)}.`,
    "",
    "---",
    "_Generated by [Claude Code](https://claude.ai/code)_",
    "",
  ].join("\n");
}

/** Why the result mustn't go on the PR, or undefined when it may. */
export function commentRefusal(at: {
  pr: number;
  dirty: boolean;
  head: string;
  prHead: string;
}): string | undefined {
  if (at.dirty)
    return "the working tree has changes that aren't committed, so the result wouldn't be the commit's";
  if (at.head !== at.prHead)
    return `HEAD is ${at.head.slice(0, 7)} but PR #${at.pr}'s head is ${at.prHead.slice(0, 7)}, so the result wouldn't be the PR's`;
  return undefined;
}

const GO_OS: Record<string, string> = { darwin: "darwin", linux: "linux" };
const GO_ARCH: Record<string, string> = { arm64: "arm64", x64: "amd64" };

/**
 * The OSV-Scanner release pinned in scripts/osv-scanner.sha256 for this machine (Node's
 * `process.platform` and `process.arch`): its version, release asset and SHA-256.
 */
export function pinnedOsvScanner(
  pins: string,
  platform: string,
  arch: string,
): { version: string; asset: string; sha256: string } {
  const version = pins.match(/^# version (\S+)$/m)?.[1];
  const os = GO_OS[platform];
  const goArch = GO_ARCH[arch];
  const asset = os && goArch ? `osv-scanner_${os}_${goArch}` : undefined;
  const sha256 = asset
    ? pins.match(new RegExp(`^([0-9a-f]{64}) {2}${asset}$`, "m"))?.[1]
    : undefined;
  if (!version || !asset || !sha256)
    throw new Error(`no pinned OSV-Scanner for ${platform} ${arch}`);
  return { version, asset, sha256 };
}

/** Throws unless `binary` is there and its SHA-256 is `sha256`, so it never runs otherwise. */
export function checkOsvScanner(binary: string, sha256: string): void {
  if (!existsSync(binary))
    throw new Error(`${binary} is missing: run scripts/bootstrap.sh to fetch it`);
  const actual = createHash("sha256").update(readFileSync(binary)).digest("hex");
  if (actual !== sha256)
    throw new Error(
      `${binary} doesn't match its pinned SHA-256 (scripts/osv-scanner.sha256), so it didn't run: delete it and run scripts/bootstrap.sh`,
    );
}

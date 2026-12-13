// The blast-radius plan (ticket 311, spec 309, ADR 0051): from the files a change touches and
// the test sources, which checks run. A pure function, so every rule is tested on made-up paths
// (test/test-plan.test.ts); `test-plan.ts` reads the diff and the sources and runs it. When
// unsure, it runs more: the backstop is the full run on `main` after every merge.

/** No tests, every test, or these files. */
export type Selection =
  | { kind: "none" }
  | { kind: "all" }
  | { kind: "some"; files: string[] };

export interface Plan {
  /** Lint and typecheck. */
  static: boolean;
  /** Unit tests: `some` names the files for `vitest related` (sources and tests alike). */
  unit: Selection;
  /** Browser specs. */
  e2e: Selection;
  /** The check against the pinned Claude Code (ticket 412, ADR 0053). */
  claudeCode: boolean;
  /** Why, one line per changed file. */
  reasons: string[];
}

/** The test sources the plan reads: each file's path from the repo root, and its text. */
export interface TestSources {
  /** `test/*.test.ts`. */
  unit: Record<string, string>;
  /** Every `.ts` file in `e2e/`, specs and helpers. */
  e2e: Record<string, string>;
}

/** Paths that run everything: config, the lockfile, workflows, hooks, scripts and test infrastructure. */
export const EVERYTHING_FILES = [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  ".node-version",
  "tsconfig.json",
  "web/tsconfig.json",
  "vite.config.ts",
  "vitest.config.ts",
  "playwright.config.ts",
  "biome.json",
  "components.json",
  ".github/",
  ".githooks/",
  "scripts/",
  "test/harness.ts",
  "test/sources.ts",
  "test/fixtures/",
];

/**
 * The files a change to which can move the check against the pinned Claude Code: the list and
 * pin, what its probes are built from, the check itself, and the workflow that runs it. A launch
 * that adds an input has to add it to the list (test/claude-code.test.ts), so these suffice.
 */
export const CLAUDE_CODE_FILES = [
  "src/server/claude-code.ts",
  "src/server/claude-launch.ts",
  "src/shared/launch-options.ts",
  "scripts/claude-code-check.ts",
  "scripts/claude-code-check-lib.ts",
  ".github/workflows/ci.yml",
];

const NONE: Selection = { kind: "none" };
const ALL: Selection = { kind: "all" };

/**
 * Unit tests that read the repo's files by path rather than importing them, found from their
 * source: no import reaches them, so they run with any change to the app or the unit tests, and
 * with docs or browser files that they name.
 */
const READS_THE_REPO =
  /import\.meta\.dirname|from\s+["']\.\/sources(?:\.ts)?["']|process\.cwd\(\)|\b(?:readFileSync|readFile|readdirSync|readdir|existsSync|statSync|copyFileSync|createReadStream|resolve|join)\(\s*["'`]/;

export function repoReaders(sources: TestSources): string[] {
  return Object.keys(sources.unit)
    .filter((path) => READS_THE_REPO.test(sources.unit[path] ?? ""))
    .sort();
}

/**
 * Whether a reader's source names `path`: its file name, or a folder it is in, read as a whole:
 * written as one string (`readdirSync("docs/adr")`) or as `join`'s quoted parts ending the call
 * (`join(root, "docs", "adr")`).
 */
function names(source: string, path: string): boolean {
  const parts = path.split("/");
  if (source.includes(parts.at(-1) ?? path)) return true;
  for (let end = parts.length - 1; end > 0; end--) {
    const folder = parts.slice(0, end);
    const whole = [`"${folder.join("/")}"`, folder.map((part) => `"${part}"`).join(", ")];
    if (whole.some((written) => new RegExp(`${literal(written)}\\s*\\)`).test(source)))
      return true;
  }
  return false;
}

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The specs that import `helper`, directly or through other helpers. */
function specsUsing(helper: string, sources: TestSources): string[] {
  const importers = (target: string) => {
    const name = target.replace(/^e2e\//, "").replace(/\.ts$/, "");
    const imported = new RegExp(`from\\s+["']\\./${literal(name)}(?:\\.ts)?["']`);
    return Object.keys(sources.e2e).filter((path) =>
      imported.test(sources.e2e[path] ?? ""),
    );
  };
  const seen = new Set<string>([helper]);
  const queue = [helper];
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    for (const importer of importers(next)) {
      if (seen.has(importer)) continue;
      seen.add(importer);
      queue.push(importer);
    }
  }
  return [...seen].filter((path) => path.endsWith(".spec.ts")).sort();
}

/** Where the docs' screenshots live, the spec that makes them and the unit check over them. */
const DOCS_SCREENSHOTS = "docs/screenshots";
const DOCS_SCREENSHOTS_SPEC = "e2e/docs-screenshots-phone.spec.ts";
const DOCS_SCREENSHOTS_CHECK = "test/docs-screenshots.test.ts";

/**
 * What one changed file needs. `everything` wins over the rest; `static` is lint and typecheck,
 * `readers` every repo reader.
 */
interface Need {
  everything?: boolean;
  static?: boolean;
  readers?: boolean;
  /** Every unit test, for app code that no import can reach any more. */
  allUnit?: boolean;
  unit?: string[];
  e2e?: Selection;
  reason: string;
}

/** A browser file's need: its specs, lint and typecheck, and only the repo readers naming it. */
function browserNeed(specs: Selection, why: string, readBy: string[]): Need {
  return {
    static: true,
    unit: readBy,
    e2e: specs,
    reason: readBy.length > 0 ? `${why}, read by ${readBy.join(", ")}` : why,
  };
}

function need(
  path: string,
  sources: TestSources,
  readers: string[],
  deleted: boolean,
): Need {
  const readBy = readers.filter((reader) => names(sources.unit[reader] ?? "", path));
  if (path.endsWith(".md"))
    return readBy.length > 0
      ? { unit: readBy, reason: `${path}: docs read by ${readBy.join(", ")}` }
      : { reason: `${path}: docs, no test reads it` };
  if (
    EVERYTHING_FILES.some((entry) =>
      entry.endsWith("/") ? path.startsWith(entry) : path === entry,
    )
  )
    return { everything: true, reason: `${path}: infrastructure, so everything runs` };
  if (path === "osv-scanner.toml")
    return { reason: `${path}: OSV-Scanner runs on every PR, no test suite` };
  if ((path.startsWith("src/") || path.startsWith("web/")) && deleted)
    return {
      static: true,
      readers: true,
      allUnit: true,
      e2e: ALL,
      reason: `${path}: deleted app code, so every unit test and every browser test runs`,
    };
  if (path.startsWith("src/") || path.startsWith("web/"))
    return {
      static: true,
      readers: true,
      unit: [path],
      e2e: ALL,
      reason: `${path}: the app: unit tests that import it, the repo readers, every browser test`,
    };
  if (/^test\/[^/]+\.test\.ts$/.test(path))
    return {
      static: true,
      readers: true,
      unit: [path],
      reason: `${path}: a unit test, run with the repo readers`,
    };
  // A browser file is read by no unit test's imports, so only the repo readers that name it run
  // with it (ticket 312), as with docs.
  if (/^e2e\/[^/]+\.spec\.ts$/.test(path))
    return browserNeed(
      { kind: "some", files: [path] },
      `${path}: a browser spec`,
      readBy,
    );
  const snapshot = path.match(/^(e2e\/[^/]+\.spec\.ts)-snapshots\//);
  if (snapshot?.[1])
    return browserNeed(
      { kind: "some", files: [snapshot[1]] },
      `${path}: a snapshot of ${snapshot[1]}`,
      readBy,
    );
  // A docs screenshot is the baseline of the spec that makes it (ticket 296), and the check that
  // every picture is shown and small enough runs with it.
  if (path.startsWith(`${DOCS_SCREENSHOTS}/`))
    return browserNeed(
      { kind: "some", files: [DOCS_SCREENSHOTS_SPEC] },
      `${path}: a docs screenshot made by ${DOCS_SCREENSHOTS_SPEC}`,
      [...new Set([...readBy, DOCS_SCREENSHOTS_CHECK])].sort(),
    );
  if (/^e2e\/[^/]+\.ts$/.test(path)) {
    const specs = specsUsing(path, sources);
    return specs.length > 0
      ? browserNeed(
          { kind: "some", files: specs },
          `${path}: browser helper used by ${specs.join(", ")}`,
          readBy,
        )
      : browserNeed(
          ALL,
          `${path}: browser helper no spec is found to import, so every spec runs`,
          readBy,
        );
  }
  return {
    everything: true,
    reason: `${path}: not known to the rules, so everything runs`,
  };
}

/** Every check, for `reason`. */
export function everything(...reasons: string[]): Plan {
  return { static: true, unit: ALL, e2e: ALL, claudeCode: true, reasons };
}

function union(a: Selection, b: Selection): Selection {
  if (a.kind === "all" || b.kind === "all") return ALL;
  if (a.kind === "none") return b;
  if (b.kind === "none") return a;
  return { kind: "some", files: [...new Set([...a.files, ...b.files])].sort() };
}

/**
 * The plan for a change of `changed` files (paths from the repo root; a rename as both paths),
 * of which the change deletes `deleted`. `null` means the diff couldn't be read.
 */
export function testPlan(
  changed: string[] | null,
  sources: TestSources,
  deleted: readonly string[] = [],
): Plan {
  if (changed === null)
    return everything("the changed files couldn't be read, so everything runs");
  if (changed.length === 0)
    return everything("no changed file was found, so everything runs");
  const readers = repoReaders(sources);
  const gone = new Set(deleted);
  const needs = changed.map((path) => need(path, sources, readers, gone.has(path)));
  const reasons = needs.map((each) => each.reason);
  const claudeCode = changed.some((path) => CLAUDE_CODE_FILES.includes(path));
  if (needs.some((each) => each.everything))
    return { ...everything(...reasons), claudeCode };
  const withReaders = needs.some((each) => each.readers);
  const unitFiles = [
    ...new Set([
      ...needs.flatMap((each) => each.unit ?? []),
      ...(withReaders ? readers : []),
    ]),
  ];
  return {
    static: needs.some((each) => each.static),
    unit: needs.some((each) => each.allUnit)
      ? ALL
      : unitFiles.length > 0
        ? { kind: "some", files: unitFiles }
        : NONE,
    e2e: needs.reduce<Selection>(
      (selection, each) => union(selection, each.e2e ?? NONE),
      NONE,
    ),
    claudeCode,
    reasons,
  };
}

/**
 * The command that runs `suite`'s part of `plan` in shard `shard` (`1/2`; the whole suite when
 * left out), or null when the suite has nothing to run. Everything is the command
 * `pnpm ci:local` runs too.
 */
export function suiteCommand(
  plan: Plan,
  suite: "unit" | "e2e",
  shard?: string,
): string[] | null {
  const selection = plan[suite];
  if (selection.kind === "none") return null;
  const sharded = shard === undefined ? [] : [`--shard=${shard}`];
  if (suite === "unit")
    return selection.kind === "all"
      ? ["pnpm", "test", ...sharded]
      : [
          "pnpm",
          "exec",
          "vitest",
          "related",
          "--run",
          "--passWithNoTests",
          ...sharded,
          ...selection.files,
        ];
  return selection.kind === "all"
    ? ["pnpm", "test:e2e", ...sharded]
    : ["pnpm", "test:e2e", ...sharded, "--pass-with-no-tests", ...selection.files];
}

/** One step of the local check. */
export interface LocalStep {
  name: "lint" | "typecheck" | "unit" | "browser";
  command: string[];
  /** What it runs, in words. */
  what: string;
}

/** What the pre-push check runs on this machine, and what it leaves to GitHub. */
export interface LocalRun {
  steps: LocalStep[];
  onGitHub: string[];
}

const counted = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * The plan as the pre-push check runs it (ticket 312): lint always, since it takes a second;
 * typecheck and the unit tests as planned; only the browser specs the change touched, since
 * every spec is GitHub's to run.
 */
export function localRun(plan: Plan): LocalRun {
  const steps: LocalStep[] = [{ name: "lint", command: ["pnpm", "lint"], what: "lint" }];
  if (plan.static)
    steps.push({ name: "typecheck", command: ["pnpm", "typecheck"], what: "typecheck" });
  const unit = suiteCommand(plan, "unit");
  if (unit)
    steps.push({
      name: "unit",
      command: unit,
      what:
        plan.unit.kind === "some"
          ? `unit tests related to ${counted(plan.unit.files.length, "file", "files")}`
          : "every unit test",
    });
  if (plan.e2e.kind === "some") {
    const command = suiteCommand(plan, "e2e");
    if (command)
      steps.push({
        name: "browser",
        command,
        what: `${plan.e2e.files.length === 1 ? "browser spec" : "browser specs"} ${described(plan.e2e, "")}`,
      });
  }
  return { steps, onGitHub: plan.e2e.kind === "all" ? ["every browser spec"] : [] };
}

/** What the local check runs here and what it leaves to GitHub, for the terminal. */
export function localSummary(run: LocalRun): string {
  const here = `Here: ${run.steps.map((step) => step.what).join(", ")}.`;
  return run.onGitHub.length > 0
    ? `${here}\nOn GitHub's run of the pull request: ${run.onGitHub.join(", ")}.`
    : here;
}

/** The most browser shards a run uses: every spec runs in this many. */
const MAX_E2E_SHARDS = 4;
/** Picked specs per browser shard, so a handful runs in one and many spread out. */
const SPECS_PER_SHARD = 10;

/** The browser shards: four for every spec, one per ten picked specs, up to four. */
function e2eShards(plan: Plan): string[] {
  if (plan.e2e.kind === "none") return [];
  const count =
    plan.e2e.kind === "all"
      ? MAX_E2E_SHARDS
      : Math.min(MAX_E2E_SHARDS, Math.ceil(plan.e2e.files.length / SPECS_PER_SHARD));
  return Array.from({ length: count }, (_, i) => `${i + 1}/${count}`);
}

/** The plan job's outputs: whether each job runs, and the browser shards as a JSON list. */
export function githubOutputs(plan: Plan): Record<string, string> {
  return {
    static: String(plan.static),
    unit: String(plan.unit.kind !== "none"),
    e2e: String(plan.e2e.kind !== "none"),
    "e2e-shards": JSON.stringify(e2eShards(plan)),
    "claude-code": String(plan.claudeCode),
  };
}

function described(selection: Selection, all: string, related = ""): string {
  if (selection.kind === "none") return "none";
  if (selection.kind === "all") return all;
  const files = selection.files;
  const list =
    files.length === 1
      ? files[0]
      : `${files.slice(0, -1).join(", ")} and ${files.at(-1)}`;
  return `${list}${related}`;
}

/** What the plan runs and why, as Markdown for the run's summary and the terminal. */
export function planSummary(plan: Plan): string {
  return [
    "## Tests picked by the blast radius of the change (ADR 0051)",
    "",
    `- Lint and typecheck: ${plan.static ? "run" : "skipped"}`,
    `- Unit: ${described(plan.unit, "every test", ", with the unit tests that import them")}`,
    `- Browser: ${described(plan.e2e, "every spec")}`,
    `- Pinned Claude Code: ${plan.claudeCode ? "run" : "skipped"}`,
    "",
    "Why:",
    "",
    ...plan.reasons.map((reason) => `- ${reason}`),
    "",
  ].join("\n");
}

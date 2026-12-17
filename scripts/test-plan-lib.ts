// The blast-radius plan (ticket 311, spec 309, ADR 0051, cut to three rules by issue 754): from
// the files a change touches and the browser test sources, which checks run. Docs run lint and
// the unit tests; a browser spec, its snapshot or a helper runs those specs; anything else runs
// everything. A pure function, so every rule is tested on made-up paths (test/test-plan.test.ts);
// `test-plan.ts` reads the diff and the sources and runs it. When unsure, it runs everything: the
// backstop is the full run on `main` after every merge.

/** No tests, every test, or these files. */
export type Selection =
  { kind: "none" } | { kind: "all" } | { kind: "some"; files: string[] };

export interface Plan {
  /** Lint and typecheck. */
  static: boolean;
  /** Unit tests: `some` names the files for `vitest related` (sources and tests alike). */
  unit: Selection;
  /** Browser specs, on the Pixel 7 in Chromium and on desktop. */
  e2e: Selection;
  /** The phone specs and Storyboard walks in WebKit on an iPhone (ticket 391). */
  iphone: Selection;
  /** The check against the pinned Claude Code (ticket 412, ADR 0053). */
  claudeCode: boolean;
  /** The Host on a Linux runner: k-factory's own repo developed from a Session (tickets 527, 676). */
  host: boolean;
  /** Install, update and uninstall through systemd's user manager on a Linux runner (ticket 811). */
  linuxInstall: boolean;
  /** Why, one line per changed file. */
  reasons: string[];
}

/** The test sources the plan reads: each browser file's path from the repo root, and its text. */
export interface TestSources {
  /** Every `.ts` file in `e2e/`, specs and helpers. */
  e2e: Record<string, string>;
}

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

/**
 * The files a change to which can move the Host job (tickets 527 and 676): the run itself and
 * its stand-ins, the toolchain a Workspace bootstraps, the pre-push hook its push runs, the
 * server's start, and the workflow. A path ending in `/` stands for every file under it.
 */
export const HOST_FILES = [
  "scripts/ci-host.sh",
  "test/fixtures/host/",
  "test/fixtures/fake-claude.mjs",
  "scripts/bootstrap.sh",
  "scripts/env.sh",
  "scripts/fix-node-pty.mjs",
  ".githooks/",
  "src/server/main.ts",
  "src/server/config.ts",
  "package.json",
  "pnpm-lock.yaml",
  ".node-version",
  ".github/workflows/ci.yml",
];

/**
 * The files a change to which can move the Linux install job (ticket 811): the run and its
 * stand-ins, the `k-factory` command and what install, update and uninstall call, the toolchain
 * they bootstrap, the server they start, and the workflow.
 */
export const LINUX_INSTALL_FILES = [
  "scripts/ci-linux-install.sh",
  "test/fixtures/host/",
  "test/fixtures/fake-claude.mjs",
  "scripts/k-factory",
  "scripts/cli.ts",
  "scripts/host-service.ts",
  "scripts/install-lib.ts",
  "scripts/update-lib.ts",
  "scripts/recover-lib.ts",
  "scripts/tailscale-serve.ts",
  "src/server/snapshots.ts",
  "src/server/version.ts",
  "scripts/bootstrap.sh",
  "scripts/env.sh",
  "scripts/fix-node-pty.mjs",
  "src/server/main.ts",
  "src/server/config.ts",
  "package.json",
  "pnpm-lock.yaml",
  ".node-version",
  ".github/workflows/ci.yml",
];

const listed = (list: readonly string[], path: string) =>
  list.some((entry) => (entry.endsWith("/") ? path.startsWith(entry) : path === entry));

/** The specs the iPhone project runs (`playwright.config.ts`): phone specs and walks. */
const IPHONE_SPEC = /^e2e\/(?:[^/]+-phone|storyboard-\d{2}-[a-z0-9-]+)\.spec\.ts$/;

const NONE: Selection = { kind: "none" };
const ALL: Selection = { kind: "all" };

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

/** The browser specs one changed file runs, or null when it runs everything. */
function specsFor(path: string, sources: TestSources): string[] | null {
  if (/^e2e\/[^/]+\.spec\.ts$/.test(path)) return [path];
  const snapshot = path.match(/^(e2e\/[^/]+\.spec\.ts)-snapshots\//)?.[1];
  if (snapshot) return [snapshot];
  if (/^e2e\/[^/]+\.ts$/.test(path)) {
    const specs = specsUsing(path, sources);
    // A helper no spec is found to import may be read another way.
    return specs.length > 0 ? specs : null;
  }
  return null;
}

/** Docs: Markdown anywhere, and anything under `docs/`. */
const isDocs = (path: string) => path.endsWith(".md") || path.startsWith("docs/");

/** Every check, for `reason`. */
export function everything(...reasons: string[]): Plan {
  return {
    static: true,
    unit: ALL,
    e2e: ALL,
    iphone: ALL,
    claudeCode: true,
    host: true,
    linuxInstall: true,
    reasons,
  };
}

/**
 * The plan for a change of `changed` files (paths from the repo root; a rename as both paths).
 * `null` means the diff couldn't be read. First match per file: docs run lint and every unit
 * test, which is how a test that reads a doc by path still runs; a unit test runs itself, and a
 * browser spec, its snapshot or a helper those specs, with lint and typecheck; anything else
 * runs everything.
 */
export function testPlan(changed: string[] | null, sources: TestSources): Plan {
  if (changed === null)
    return everything("the changed files couldn't be read, so everything runs");
  if (changed.length === 0)
    return everything("no changed file was found, so everything runs");
  const claudeCode = changed.some((path) => listed(CLAUDE_CODE_FILES, path));
  const host = changed.some((path) => listed(HOST_FILES, path));
  const linuxInstall = changed.some((path) => listed(LINUX_INSTALL_FILES, path));
  const reasons: string[] = [];
  let docs = false;
  const tests = new Set<string>();
  const specs = new Set<string>();
  let all = false;
  for (const path of changed) {
    if (isDocs(path)) {
      docs = true;
      reasons.push(`${path}: docs, so lint and the unit tests`);
      continue;
    }
    if (/^test\/[^/]+\.test\.ts$/.test(path)) {
      tests.add(path);
      reasons.push(`${path}: a unit test, so itself`);
      continue;
    }
    const picked = specsFor(path, sources);
    if (picked) {
      for (const spec of picked) specs.add(spec);
      reasons.push(`${path}: browser, so ${picked.join(", ")}`);
      continue;
    }
    all = true;
    reasons.push(`${path}: so everything runs`);
  }
  if (all) return { ...everything(...reasons), claudeCode, host, linuxInstall };
  const e2e: Selection =
    specs.size > 0 ? { kind: "some", files: [...specs].sort() } : NONE;
  const iphoneFiles = [...specs].filter((spec) => IPHONE_SPEC.test(spec)).sort();
  return {
    static: specs.size > 0 || tests.size > 0,
    unit: docs ? ALL : tests.size > 0 ? { kind: "some", files: [...tests].sort() } : NONE,
    e2e,
    iphone: iphoneFiles.length > 0 ? { kind: "some", files: iphoneFiles } : NONE,
    claudeCode,
    host,
    linuxInstall,
    reasons,
  };
}

/** The Playwright projects each browser job runs: together, every project. */
const PROJECTS = { e2e: ["phone", "desktop"], iphone: ["iphone"] } as const;

/** `pnpm test:e2e` on `selection`, in `projects` (every one when left out). */
function browserCommand(
  selection: Selection,
  sharded: string[],
  projects: readonly string[] = [],
): string[] {
  const command = [
    "pnpm",
    "test:e2e",
    ...projects.map((project) => `--project=${project}`),
    ...sharded,
  ];
  return selection.kind === "some"
    ? [...command, "--pass-with-no-tests", ...selection.files]
    : command;
}

/**
 * The command that runs `suite`'s part of `plan` on GitHub in shard `shard` (`1/2`; the whole
 * suite when left out), or null when the suite has nothing to run. Everything is the command
 * `pnpm ci:local` runs too, the browser suite split by Playwright project between the e2e and
 * iPhone jobs (ticket 391).
 */
export function suiteCommand(
  plan: Plan,
  suite: "unit" | "e2e" | "iphone",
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
  return browserCommand(selection, sharded, PROJECTS[suite]);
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
 * typecheck and the unit tests as planned, but none for docs alone; only the browser specs the change touched, since
 * every spec is GitHub's to run.
 */
export function localRun(plan: Plan): LocalRun {
  const steps: LocalStep[] = [{ name: "lint", command: ["pnpm", "lint"], what: "lint" }];
  if (plan.static)
    steps.push({ name: "typecheck", command: ["pnpm", "typecheck"], what: "typecheck" });
  // A docs-only push runs lint alone here (the Owner, Dec 12); GitHub runs the unit tests.
  const docsOnly = !plan.static && plan.unit.kind === "all";
  const unit = docsOnly ? null : suiteCommand(plan, "unit");
  if (unit)
    steps.push({
      name: "unit",
      command: unit,
      what:
        plan.unit.kind === "some"
          ? `unit tests related to ${counted(plan.unit.files.length, "file", "files")}`
          : "every unit test",
    });
  // Every project the checkout has, so in WebKit too where it is installed (ticket 391).
  if (plan.e2e.kind === "some") {
    steps.push({
      name: "browser",
      command: browserCommand(plan.e2e, []),
      what: `${plan.e2e.files.length === 1 ? "browser spec" : "browser specs"} ${described(plan.e2e, "")}`,
    });
  }
  const onGitHub = [
    ...(docsOnly ? ["every unit test"] : []),
    ...(plan.e2e.kind === "all" ? ["every browser spec"] : []),
  ];
  return { steps, onGitHub };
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

/** A browser job's shards: four for every spec, one per ten picked specs, up to four. */
function browserShards(selection: Selection): string[] {
  if (selection.kind === "none") return [];
  const count =
    selection.kind === "all"
      ? MAX_E2E_SHARDS
      : Math.min(MAX_E2E_SHARDS, Math.ceil(selection.files.length / SPECS_PER_SHARD));
  return Array.from({ length: count }, (_, i) => `${i + 1}/${count}`);
}

/** The plan job's outputs: whether each job runs, and the browser shards as a JSON list. */
export function githubOutputs(plan: Plan): Record<string, string> {
  return {
    static: String(plan.static),
    unit: String(plan.unit.kind !== "none"),
    e2e: String(plan.e2e.kind !== "none"),
    "e2e-shards": JSON.stringify(browserShards(plan.e2e)),
    iphone: String(plan.iphone.kind !== "none"),
    "iphone-shards": JSON.stringify(browserShards(plan.iphone)),
    "claude-code": String(plan.claudeCode),
    host: String(plan.host),
    "linux-install": String(plan.linuxInstall),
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
    `- iPhone (WebKit): ${described(plan.iphone, "every spec")}`,
    `- Pinned Claude Code: ${plan.claudeCode ? "run" : "skipped"}`,
    `- Host: ${plan.host ? "run" : "skipped"}`,
    `- Linux install: ${plan.linuxInstall ? "run" : "skipped"}`,
    "",
    "Why:",
    "",
    ...plan.reasons.map((reason) => `- ${reason}`),
    "",
  ].join("\n");
}

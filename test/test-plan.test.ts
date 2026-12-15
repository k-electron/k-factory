import { describe, expect, test } from "vitest";
import {
  EVERYTHING_FILES,
  everything,
  githubOutputs,
  localRun,
  localSummary,
  planSummary,
  repoReaders,
  suiteCommand,
  type TestSources,
  testPlan,
} from "../scripts/test-plan-lib.ts";

/**
 * Ticket 311 (spec 309, ADR 0051): a change runs the tests it can affect, picked from the files
 * it touches, and everything when unsure. The plan is a pure function of the changed files and
 * the test sources, so each rule is checked here on made-up paths and sources.
 */

/** Made-up test sources: two that import what they test, two that read the repo as text. */
const SOURCES: TestSources = {
  unit: {
    "test/route.test.ts": `import { route } from "../src/server/route.ts";\n`,
    "test/drag.test.ts": `import { drag } from "../web/src/drag.ts";\n`,
    "test/theme.test.ts": `const css = readFileSync(join(import.meta.dirname, "..", "web", "src", "index.css"), "utf8");\n`,
    "test/design-specimen.test.ts": `const doc = join(import.meta.dirname, "..", "docs", "design-language.md");\n`,
  },
  e2e: {
    "e2e/board.spec.ts": `import { openBoard } from "./board.ts";\n`,
    "e2e/drag.spec.ts": `import { press } from "./motion.ts";\n`,
    "e2e/sheet-phone.spec.ts": `import { glide } from "./glide";\n`,
    "e2e/board.ts": `import { press } from "./motion.ts";\n`,
    "e2e/motion.ts": `export const press = 1;\n`,
    "e2e/glide.ts": `export const glide = 1;\n`,
  },
};

const READERS = ["test/design-specimen.test.ts", "test/theme.test.ts"];

/**
 * A made-up reader's source that reads a whole folder of this repo. Built from its parts, so
 * this file's own text doesn't read as reading that folder, which would run it with every
 * change there.
 */
const readsFolder = (parts: string[]) =>
  `readdirSync(join(import.meta.dirname, ${["..", ...parts].map((part) => JSON.stringify(part)).join(", ")}))`;

describe("the blast-radius plan (ticket 311)", () => {
  test("a test that reads the repo by path is a repo reader, found from its source", () => {
    expect(repoReaders(SOURCES)).toEqual(READERS);
    const more = {
      ...SOURCES.unit,
      "test/a.test.ts": `const text = readFileSync("CONTRIBUTING.md", "utf8");\n`,
      "test/b.test.ts": `import { WEB, sourceFiles } from "./sources.ts";\n`,
      "test/c.test.ts": `const names = readdirSync(".github/workflows");\n`,
      "test/d.test.ts": `const root = process.cwd();\n`,
      "test/e.test.ts": `const dist = resolve("dist/web");\n`,
    };
    expect(repoReaders({ ...SOURCES, unit: more })).toEqual([
      "test/a.test.ts",
      "test/b.test.ts",
      "test/c.test.ts",
      "test/d.test.ts",
      "test/design-specimen.test.ts",
      "test/e.test.ts",
      "test/theme.test.ts",
    ]);
  });

  test("Markdown is docs and runs no suite", () => {
    const plan = testPlan(
      ["README.md", "docs/adr/0051-x.md", "docs/retros/311-y.md"],
      SOURCES,
    );
    expect(plan).toMatchObject({
      static: false,
      unit: { kind: "none" },
      e2e: { kind: "none" },
    });
    expect(plan.reasons).toEqual([
      "README.md: docs, no test reads it",
      "docs/adr/0051-x.md: docs, no test reads it",
      "docs/retros/311-y.md: docs, no test reads it",
    ]);
  });

  test("a Markdown file that a repo reader names runs those readers", () => {
    const plan = testPlan(["docs/design-language.md"], SOURCES);
    expect(plan).toMatchObject({
      static: false,
      unit: { kind: "some", files: ["test/design-specimen.test.ts"] },
      e2e: { kind: "none" },
    });
    expect(plan.reasons).toEqual([
      "docs/design-language.md: docs read by test/design-specimen.test.ts",
    ]);
    // A reader of a whole folder names every file in it.
    const adrs = {
      ...SOURCES,
      unit: {
        "test/adr.test.ts": readsFolder(["docs", "adr"]),
      },
    };
    expect(testPlan(["docs/adr/0051-x.md", "docs/retros/x.md"], adrs).unit).toEqual({
      kind: "some",
      files: ["test/adr.test.ts"],
    });
  });

  test("config, the lockfile, workflows, hooks, scripts and test infrastructure run everything", () => {
    for (const file of [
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
      ".github/workflows/ci.yml",
      ".github/actions/setup/action.yml",
      ".githooks/pre-push",
      "scripts/test-plan.ts",
      "test/harness.ts",
      "test/sources.ts",
      "test/fixtures/fake-claude.mjs",
    ]) {
      const plan = testPlan([file], SOURCES);
      expect(plan, file).toMatchObject({
        static: true,
        unit: { kind: "all" },
        e2e: { kind: "all" },
      });
      // WebKit's own setup says so: it also runs the iPhone's WebKit run whole (ticket 391).
      expect(plan.reasons, file).toHaveLength(1);
      expect(plan.reasons[0], file).toMatch(
        new RegExp(
          `^${file.replace(/[.]/g, "\\.")}: infrastructure.*, so everything runs`,
        ),
      );
    }
    expect(EVERYTHING_FILES).toContain("pnpm-lock.yaml");
  });

  test("the app runs the unit tests that import it, the repo readers, and every browser test", () => {
    for (const file of ["src/server/route.ts", "web/src/drag.ts", "web/index.html"]) {
      const plan = testPlan([file], SOURCES);
      expect(plan, file).toMatchObject({
        static: true,
        unit: { kind: "some", files: [file, ...READERS] },
        e2e: { kind: "all" },
      });
      expect(plan.reasons, file).toEqual([
        `${file}: the app: unit tests that import it, the repo readers, every browser test`,
      ]);
    }
  });

  test("deleting app code runs every unit test, since no import reaches a deleted file", () => {
    // `vitest related` can't be given a file that is gone, so the tests that imported it would
    // never be picked; when unsure, it runs more.
    for (const file of ["src/server/route.ts", "web/src/drag.ts"]) {
      const plan = testPlan([file], SOURCES, [file]);
      expect(plan, file).toMatchObject({
        static: true,
        unit: { kind: "all" },
        e2e: { kind: "all" },
      });
      expect(plan.reasons, file).toEqual([
        `${file}: deleted app code, so every unit test and every browser test runs`,
      ]);
    }
    // One deleted file makes every unit test run, whatever else the change touches.
    expect(
      testPlan(
        ["README.md", "test/route.test.ts", "src/server/route.ts", "src/server/new.ts"],
        SOURCES,
        ["src/server/route.ts"],
      ).unit,
    ).toEqual({ kind: "all" });
    // A deleted unit test has nothing left that imports it, and needs nothing more.
    expect(
      testPlan(["test/route.test.ts"], SOURCES, ["test/route.test.ts"]).unit,
    ).toEqual({ kind: "some", files: ["test/route.test.ts", ...READERS] });
  });

  test("a unit test runs itself and the repo readers", () => {
    const plan = testPlan(["test/route.test.ts"], SOURCES);
    expect(plan).toMatchObject({
      static: true,
      unit: { kind: "some", files: ["test/route.test.ts", ...READERS] },
      e2e: { kind: "none" },
    });
  });

  test("a browser spec runs itself, with lint and typecheck and no unit test", () => {
    const plan = testPlan(["e2e/drag.spec.ts"], SOURCES);
    expect(plan).toMatchObject({
      static: true,
      unit: { kind: "none" },
      e2e: { kind: "some", files: ["e2e/drag.spec.ts"] },
    });
  });

  test("a change in e2e/ runs only the repo readers that name it (ticket 312)", () => {
    const scan = {
      ...SOURCES,
      unit: {
        ...SOURCES.unit,
        "test/e2e-scan.test.ts": readsFolder(["e2e"]),
      },
    };
    for (const file of [
      "e2e/drag.spec.ts",
      "e2e/motion.ts",
      "e2e/board.spec.ts-snapshots/board-phone-linux.png",
    ]) {
      const plan = testPlan([file], scan);
      expect(plan.unit, file).toEqual({ kind: "some", files: ["test/e2e-scan.test.ts"] });
      expect(plan.reasons[0], file).toMatch(/, read by test\/e2e-scan\.test\.ts$/);
    }
  });

  test("a browser helper runs the specs that import it, directly or through other helpers", () => {
    expect(testPlan(["e2e/motion.ts"], SOURCES).e2e).toEqual({
      kind: "some",
      files: ["e2e/board.spec.ts", "e2e/drag.spec.ts"],
    });
    // Imported without its extension.
    expect(testPlan(["e2e/glide.ts"], SOURCES).e2e).toEqual({
      kind: "some",
      files: ["e2e/sheet-phone.spec.ts"],
    });
    expect(testPlan(["e2e/motion.ts"], SOURCES).reasons).toEqual([
      "e2e/motion.ts: browser helper used by e2e/board.spec.ts, e2e/drag.spec.ts",
    ]);
  });

  test("a file in e2e/ that no spec is found to import runs every spec", () => {
    // It may be read some other way (a fixture, a dynamic import), so when unsure, it runs more.
    const sources = {
      ...SOURCES,
      e2e: { ...SOURCES.e2e, "e2e/fixture.ts": `export const page = "x";\n` },
    };
    const plan = testPlan(["e2e/fixture.ts"], sources);
    // Like any file in e2e/, it runs only the repo readers that name it (ticket 312).
    expect(plan).toMatchObject({
      static: true,
      unit: { kind: "none" },
      e2e: { kind: "all" },
    });
    expect(plan.reasons).toEqual([
      "e2e/fixture.ts: browser helper no spec is found to import, so every spec runs",
    ]);
  });

  test("a snapshot runs its spec", () => {
    expect(
      testPlan(["e2e/board.spec.ts-snapshots/board-phone-linux.png"], SOURCES).e2e,
    ).toEqual({ kind: "some", files: ["e2e/board.spec.ts"] });
  });

  test("a docs screenshot runs the spec that makes it, not every check", () => {
    const plan = testPlan(["docs/screenshots/board-light.png"], SOURCES);
    expect(plan.e2e).toEqual({
      kind: "some",
      files: ["e2e/docs-screenshots-phone.spec.ts"],
    });
    expect(plan.unit).not.toEqual({ kind: "all" });
  });

  test("osv-scanner.toml runs no suite, since OSV-Scanner runs on every PR", () => {
    expect(testPlan(["osv-scanner.toml"], SOURCES)).toMatchObject({
      static: false,
      unit: { kind: "none" },
      e2e: { kind: "none" },
      reasons: ["osv-scanner.toml: OSV-Scanner runs on every PR, no test suite"],
    });
  });

  test("a file the rules don't know runs everything", () => {
    for (const file of [
      "docs/screens/home.png",
      "LICENSE",
      "e2e/notes.txt",
      "test/helpers.ts",
    ]) {
      const plan = testPlan([file], SOURCES);
      expect(plan, file).toMatchObject({
        static: true,
        unit: { kind: "all" },
        e2e: { kind: "all" },
      });
      expect(plan.reasons, file).toEqual([
        `${file}: not known to the rules, so everything runs`,
      ]);
    }
  });

  test("a diff that can't be read, or holds no file, runs everything", () => {
    expect(testPlan(null, SOURCES)).toMatchObject({
      static: true,
      unit: { kind: "all" },
      e2e: { kind: "all" },
      reasons: ["the changed files couldn't be read, so everything runs"],
    });
    expect(testPlan([], SOURCES)).toMatchObject({
      unit: { kind: "all" },
      reasons: ["no changed file was found, so everything runs"],
    });
  });

  test("a change of several files runs what each needs, once", () => {
    const plan = testPlan(
      ["README.md", "test/route.test.ts", "e2e/drag.spec.ts", "e2e/motion.ts"],
      SOURCES,
    );
    expect(plan).toMatchObject({
      static: true,
      unit: { kind: "some", files: ["test/route.test.ts", ...READERS] },
      e2e: { kind: "some", files: ["e2e/board.spec.ts", "e2e/drag.spec.ts"] },
    });
    expect(plan.reasons).toHaveLength(4);
    // One file that runs everything makes the whole plan everything.
    expect(testPlan(["README.md", "package.json"], SOURCES).e2e).toEqual({ kind: "all" });
    expect(testPlan(["e2e/drag.spec.ts", "src/server/route.ts"], SOURCES).e2e).toEqual({
      kind: "all",
    });
  });

  test("each suite's command: everything is ci:local's own, a selection names its files", () => {
    const all = testPlan(null, SOURCES);
    expect(suiteCommand(all, "unit", "1/2")).toEqual(["pnpm", "test", "--shard=1/2"]);
    expect(suiteCommand(all, "e2e", "3/4")).toEqual([
      "pnpm",
      "test:e2e",
      "--project=phone",
      "--project=desktop",
      "--shard=3/4",
    ]);
    const some = testPlan(["e2e/drag.spec.ts", "test/route.test.ts"], SOURCES);
    expect(suiteCommand(some, "unit", "2/2")).toEqual([
      "pnpm",
      "exec",
      "vitest",
      "related",
      "--run",
      "--passWithNoTests",
      "--shard=2/2",
      "test/route.test.ts",
      ...READERS,
    ]);
    expect(suiteCommand(some, "e2e", "1/1")).toEqual([
      "pnpm",
      "test:e2e",
      "--project=phone",
      "--project=desktop",
      "--shard=1/1",
      "--pass-with-no-tests",
      "e2e/drag.spec.ts",
    ]);
    expect(suiteCommand(testPlan(["README.md"], SOURCES), "unit", "1/2")).toBeNull();
  });

  test("GitHub's jobs run or skip by the plan, with one browser shard for a few specs", () => {
    expect(githubOutputs(testPlan(null, SOURCES))).toEqual({
      static: "true",
      unit: "true",
      e2e: "true",
      "e2e-shards": '["1/4","2/4","3/4","4/4"]',
      iphone: "true",
      "iphone-shards": '["1/4","2/4","3/4","4/4"]',
      "claude-code": "true",
      host: "true",
    });
    expect(githubOutputs(testPlan(["e2e/drag.spec.ts"], SOURCES))).toEqual({
      static: "true",
      unit: "false",
      e2e: "true",
      "e2e-shards": '["1/1"]',
      iphone: "false",
      "iphone-shards": "[]",
      "claude-code": "false",
      host: "false",
    });
    expect(githubOutputs(testPlan(["README.md"], SOURCES))).toEqual({
      static: "false",
      unit: "false",
      e2e: "false",
      "e2e-shards": "[]",
      iphone: "false",
      "iphone-shards": "[]",
      "claude-code": "false",
      host: "false",
    });
  });

  test("the Host run on a Linux runner runs only when a change could move its Workspace check (tickets 527 and 676)", () => {
    const picks = (files: string[] | null) => testPlan(files, SOURCES).host;
    for (const file of [
      "scripts/ci-host.sh",
      "test/fixtures/host/claude",
      "test/fixtures/fake-claude.mjs",
      "scripts/bootstrap.sh",
      "scripts/env.sh",
      "scripts/fix-node-pty.mjs",
      ".githooks/pre-push",
      "src/server/main.ts",
      "src/server/config.ts",
      "package.json",
      "pnpm-lock.yaml",
      ".node-version",
      ".github/workflows/ci.yml",
    ])
      expect(picks([file]), file).toBe(true);
    // Install, update, rollback and uninstall go through launchd on the Owner's Mac, which no
    // GitHub runner has (the Owner, Dec 15: "There really shouldn't be any Mac specific
    // dependencies"): a change to them no longer runs the Host job.
    for (const file of [
      "scripts/cli.ts",
      "scripts/install-lib.ts",
      "scripts/update-lib.ts",
      "scripts/tailscale-serve.ts",
      "scripts/k-factory",
      "src/server/snapshots.ts",
      "docs/setup.md",
      "scripts/test-plan.ts",
      "README.md",
      "web/src/App.tsx",
    ])
      expect(picks([file]), file).toBe(false);
    expect(picks(null)).toBe(true);
    expect(picks([])).toBe(true);
    expect(everything("a push run checks everything").host).toBe(true);
    expect(planSummary(testPlan(["scripts/ci-host.sh"], SOURCES))).toContain(
      "- Host: run",
    );
    expect(planSummary(testPlan(["README.md"], SOURCES))).toContain("- Host: skipped");
  });

  test("the check against the pinned Claude Code runs only when a change could move it (ticket 412)", () => {
    const picks = (files: string[] | null) => testPlan(files, SOURCES).claudeCode;
    // The list and pin, what the probes are built from, the check itself, and the workflow.
    for (const file of [
      "src/server/claude-code.ts",
      "src/server/claude-launch.ts",
      "src/shared/launch-options.ts",
      "scripts/claude-code-check.ts",
      "scripts/claude-code-check-lib.ts",
      ".github/workflows/ci.yml",
    ])
      expect(picks([file]), file).toBe(true);
    // Other infrastructure runs every test, but not this check.
    expect(picks(["scripts/test-plan.ts"])).toBe(false);
    expect(picks(["package.json", "README.md"])).toBe(false);
    expect(picks(["src/server/route.ts"])).toBe(false);
    // When unsure, it runs: an unreadable or empty diff, and every run on main.
    expect(picks(null)).toBe(true);
    expect(picks([])).toBe(true);
    expect(everything("a push run checks everything").claudeCode).toBe(true);
    expect(planSummary(testPlan(["src/server/claude-code.ts"], SOURCES))).toContain(
      "- Pinned Claude Code: run",
    );
    expect(planSummary(testPlan(["README.md"], SOURCES))).toContain(
      "- Pinned Claude Code: skipped",
    );
  });

  test("the picked browser specs are split across up to four shards, by how many there are", () => {
    /** Made-up sources with `count` specs that import one helper. */
    const using = (count: number): TestSources => ({
      unit: {},
      e2e: {
        "e2e/session.ts": `export const open = 1;\n`,
        ...Object.fromEntries(
          Array.from({ length: count }, (_, i) => [
            `e2e/s${String(i).padStart(2, "0")}.spec.ts`,
            `import { open } from "./session.ts";\n`,
          ]),
        ),
      },
    });
    const shards = (count: number) =>
      githubOutputs(testPlan(["e2e/session.ts"], using(count)))["e2e-shards"];
    // A handful runs in one shard; more add shards, ten specs to a shard, up to four.
    expect(shards(1)).toBe('["1/1"]');
    expect(shards(10)).toBe('["1/1"]');
    expect(shards(11)).toBe('["1/2","2/2"]');
    expect(shards(25)).toBe('["1/3","2/3","3/3"]');
    // A change to a helper most specs use, as e2e/session.ts is.
    expect(shards(37)).toBe('["1/4","2/4","3/4","4/4"]');
    expect(shards(78)).toBe('["1/4","2/4","3/4","4/4"]');
  });

  test("the run's summary says what was picked and why", () => {
    const summary = planSummary(testPlan(["e2e/drag.spec.ts", "README.md"], SOURCES));
    expect(summary).toBe(
      [
        "## Tests picked by the blast radius of the change (ADR 0051)",
        "",
        "- Lint and typecheck: run",
        "- Unit: none",
        "- Browser: e2e/drag.spec.ts",
        "- iPhone (WebKit): none",
        "- Pinned Claude Code: skipped",
        "- Host: skipped",
        "",
        "Why:",
        "",
        "- e2e/drag.spec.ts: a browser spec",
        "- README.md: docs, no test reads it",
        "",
      ].join("\n"),
    );
    expect(planSummary(testPlan(null, SOURCES))).toContain(
      "- Lint and typecheck: run\n- Unit: every test\n- Browser: every spec\n- iPhone (WebKit): every spec\n- Pinned Claude Code: run\n- Host: run\n",
    );
    expect(planSummary(testPlan(["README.md"], SOURCES))).toContain(
      "- Lint and typecheck: skipped\n- Unit: none\n- Browser: none\n- iPhone (WebKit): none\n- Pinned Claude Code: skipped\n",
    );
  });
});

/**
 * Ticket 391: the phone specs and the Storyboard walks run in WebKit on an iPhone too, in a job
 * of their own. On a pull request it runs by blast radius: the phone specs a change touches,
 * every one when WebKit's own setup changes, the walks for app code and other infrastructure (as
 * before), nothing for docs or unit tests, everything when unsure; every run on main runs all.
 */
describe("the iPhone's WebKit run (ticket 391)", () => {
  const PHONE: TestSources = {
    unit: SOURCES.unit,
    e2e: {
      ...SOURCES.e2e,
      "e2e/storyboard-01-catch-up.spec.ts": `import { walk } from "./storyboard.ts";\n`,
      "e2e/storyboard.ts": `export const walk = 1;\n`,
      "e2e/board-phone.spec.ts": `import { openBoard } from "./board.ts";\n`,
    },
  };
  const iphone = (files: string[] | null, deleted: string[] = []) =>
    testPlan(files, PHONE, deleted).iphone;
  const WALKS = { kind: "some", files: ["e2e/storyboard-01-catch-up.spec.ts"] };

  test("a phone spec or a walk runs in WebKit too; a desktop-shaped spec doesn't", () => {
    expect(iphone(["e2e/sheet-phone.spec.ts"])).toEqual({
      kind: "some",
      files: ["e2e/sheet-phone.spec.ts"],
    });
    expect(iphone(["e2e/storyboard-01-catch-up.spec.ts"])).toEqual(WALKS);
    expect(iphone(["e2e/drag.spec.ts"])).toEqual({ kind: "none" });
    expect(iphone(["e2e/sheet-phone.spec.ts-snapshots/sheet-iphone-linux.png"])).toEqual({
      kind: "some",
      files: ["e2e/sheet-phone.spec.ts"],
    });
  });

  test("a browser helper runs the phone specs and walks that use it in WebKit", () => {
    expect(iphone(["e2e/board.ts"])).toEqual({
      kind: "some",
      files: ["e2e/board-phone.spec.ts"],
    });
    expect(iphone(["e2e/storyboard.ts"])).toEqual(WALKS);
    expect(iphone(["e2e/motion.ts"])).toEqual({
      kind: "some",
      files: ["e2e/board-phone.spec.ts"],
    });
  });

  test("a change to WebKit's own setup runs every spec of the iPhone project", () => {
    for (const file of [
      "playwright.config.ts",
      "pnpm-lock.yaml",
      "package.json",
      ".github/workflows/ci.yml",
    ]) {
      expect(iphone([file]), file).toEqual({ kind: "all" });
      expect(testPlan([file], PHONE).reasons, file).toEqual([
        `${file}: infrastructure that sets up WebKit too, so everything runs, the iPhone's WebKit run whole`,
      ]);
    }
  });

  test("app code and other infrastructure walk the Storyboards in WebKit, as before", () => {
    expect(iphone(["web/src/drag.ts"])).toEqual(WALKS);
    expect(iphone(["src/server/route.ts"], ["src/server/route.ts"])).toEqual(WALKS);
    expect(iphone(["scripts/test-plan.ts"])).toEqual(WALKS);
    expect(iphone(["test/harness.ts", "e2e/sheet-phone.spec.ts"])).toEqual({
      kind: "some",
      files: ["e2e/sheet-phone.spec.ts", "e2e/storyboard-01-catch-up.spec.ts"],
    });
  });

  test("docs, unit tests and OSV-Scanner's config run nothing in WebKit", () => {
    expect(iphone(["README.md", "test/route.test.ts", "osv-scanner.toml"])).toEqual({
      kind: "none",
    });
  });

  test("when unsure, and on every run on main, the whole iPhone project runs", () => {
    expect(iphone(null)).toEqual({ kind: "all" });
    expect(iphone([])).toEqual({ kind: "all" });
    expect(iphone(["LICENSE"])).toEqual({ kind: "all" });
    expect(iphone(["e2e/fixture.ts"])).toEqual({ kind: "all" });
    expect(everything("a push run checks everything").iphone).toEqual({ kind: "all" });
  });

  test("its job runs or skips by the plan, sharded like the e2e job", () => {
    const outputs = (files: string[] | null) => githubOutputs(testPlan(files, PHONE));
    expect(outputs(null)).toMatchObject({
      iphone: "true",
      "iphone-shards": '["1/4","2/4","3/4","4/4"]',
    });
    expect(outputs(["e2e/sheet-phone.spec.ts"])).toMatchObject({
      iphone: "true",
      "iphone-shards": '["1/1"]',
    });
    expect(outputs(["README.md"])).toMatchObject({
      iphone: "false",
      "iphone-shards": "[]",
    });
  });

  test("each browser job runs its own projects; the local check runs every project there is", () => {
    const all = testPlan(null, PHONE);
    expect(suiteCommand(all, "e2e", "3/4")).toEqual([
      "pnpm",
      "test:e2e",
      "--project=phone",
      "--project=desktop",
      "--shard=3/4",
    ]);
    expect(suiteCommand(all, "iphone", "1/4")).toEqual([
      "pnpm",
      "test:e2e",
      "--project=iphone",
      "--shard=1/4",
    ]);
    const some = testPlan(["e2e/sheet-phone.spec.ts"], PHONE);
    expect(suiteCommand(some, "iphone", "1/1")).toEqual([
      "pnpm",
      "test:e2e",
      "--project=iphone",
      "--shard=1/1",
      "--pass-with-no-tests",
      "e2e/sheet-phone.spec.ts",
    ]);
    expect(suiteCommand(testPlan(["README.md"], PHONE), "iphone", "1/1")).toBeNull();
    expect(localRun(some).steps.at(-1)?.command).toEqual([
      "pnpm",
      "test:e2e",
      "--pass-with-no-tests",
      "e2e/sheet-phone.spec.ts",
    ]);
  });

  test("the run's summary says what runs in WebKit", () => {
    expect(planSummary(testPlan(["e2e/sheet-phone.spec.ts"], PHONE))).toContain(
      "- Browser: e2e/sheet-phone.spec.ts\n- iPhone (WebKit): e2e/sheet-phone.spec.ts\n",
    );
    expect(planSummary(testPlan(null, PHONE))).toContain(
      "- iPhone (WebKit): every spec\n",
    );
  });
});

/**
 * Ticket 312: the pre-push check runs the plan locally, so a push waits well under a minute.
 * Lint always runs (it takes a second); the browser suite as a whole stays on GitHub, so only
 * the specs the change touched run here. The Owner asked on Dec 12 that a docs-only push run
 * nothing beyond lint.
 */
describe("the local check (ticket 312)", () => {
  const commands = (files: string[] | null) =>
    localRun(testPlan(files, SOURCES)).steps.map((step) => step.command.join(" "));

  test("a docs-only change runs lint and nothing else", () => {
    expect(commands(["README.md", "docs/adr/0051-x.md"])).toEqual(["pnpm lint"]);
  });

  test("docs a repo reader names run lint and those readers", () => {
    expect(commands(["docs/design-language.md"])).toEqual([
      "pnpm lint",
      "pnpm exec vitest related --run --passWithNoTests test/design-specimen.test.ts",
    ]);
  });

  test("a change to one spec runs lint, typecheck and that spec only", () => {
    expect(commands(["e2e/drag.spec.ts"])).toEqual([
      "pnpm lint",
      "pnpm typecheck",
      "pnpm test:e2e --pass-with-no-tests e2e/drag.spec.ts",
    ]);
  });

  test("a change to the app runs its unit tests here and leaves every browser spec to GitHub", () => {
    const run = localRun(testPlan(["src/server/route.ts"], SOURCES));
    expect(run.steps.map((step) => step.command.join(" "))).toEqual([
      "pnpm lint",
      "pnpm typecheck",
      `pnpm exec vitest related --run --passWithNoTests src/server/route.ts ${READERS.join(" ")}`,
    ]);
    expect(run.onGitHub).toEqual(["every browser spec"]);
  });

  test("everything here is lint, typecheck and every unit test, and every browser spec on GitHub", () => {
    const run = localRun(testPlan(["package.json"], SOURCES));
    expect(run.steps.map((step) => step.command.join(" "))).toEqual([
      "pnpm lint",
      "pnpm typecheck",
      "pnpm test",
    ]);
    expect(run.onGitHub).toEqual(["every browser spec"]);
  });

  test("the local summary names each step, and what is left to GitHub", () => {
    expect(localSummary(localRun(testPlan(["src/server/route.ts"], SOURCES)))).toBe(
      [
        "Here: lint, typecheck, unit tests related to 3 files.",
        "On GitHub's run of the pull request: every browser spec.",
      ].join("\n"),
    );
    expect(localSummary(localRun(testPlan(["README.md"], SOURCES)))).toBe("Here: lint.");
    expect(localSummary(localRun(testPlan(["e2e/drag.spec.ts"], SOURCES)))).toBe(
      "Here: lint, typecheck, browser spec e2e/drag.spec.ts.",
    );
  });
});

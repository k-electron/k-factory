import { describe, expect, test } from "vitest";
import {
  everything,
  githubOutputs,
  localRun,
  localSummary,
  planSummary,
  suiteCommand,
  type TestSources,
  testPlan,
} from "../scripts/test-plan-lib.ts";

/**
 * Ticket 311 (spec 309, ADR 0051), cut to three rules by issue 754: a change runs the tests it
 * can affect, picked from the files it touches, and everything when unsure. Docs run lint and
 * every unit test; a unit test runs itself; a browser spec, its snapshot or a helper runs those
 * specs; anything else runs everything. The plan is a pure function of the changed files and
 * the browser sources, so each rule is checked here on made-up paths and sources.
 */

/** Made-up browser sources: specs, a helper they share, and a helper no spec imports. */
const SOURCES: TestSources = {
  e2e: {
    "e2e/board.spec.ts": `import { openBoard } from "./board.ts";\n`,
    "e2e/drag.spec.ts": `import { press } from "./motion.ts";\n`,
    "e2e/sheet-phone.spec.ts": `import { glide } from "./glide";\n`,
    "e2e/storyboard-01-first-idea.spec.ts": `import { press } from "./motion.ts";\n`,
    "e2e/board.ts": `import { press } from "./motion.ts";\n`,
    "e2e/motion.ts": `export const press = 1;\n`,
    "e2e/glide.ts": `export const glide = 1;\n`,
    "e2e/global-setup.ts": `export default async () => {};\n`,
  },
};

const ALL = { kind: "all" };
const NONE = { kind: "none" };
const some = (...files: string[]) => ({ kind: "some", files });

describe("the blast-radius plan (ticket 311, issue 754)", () => {
  test("docs run lint and every unit test, and no browser", () => {
    for (const file of [
      "README.md",
      "docs/adr/0051-x.md",
      "docs/roadmap/order.txt",
      "web/NOTES.md",
    ]) {
      const plan = testPlan([file], SOURCES);
      expect(plan, file).toMatchObject({
        static: false,
        unit: ALL,
        e2e: NONE,
        iphone: NONE,
      });
    }
  });

  test("a unit test runs itself, with lint and typecheck", () => {
    expect(testPlan(["test/route.test.ts"], SOURCES)).toMatchObject({
      static: true,
      unit: some("test/route.test.ts"),
      e2e: NONE,
      iphone: NONE,
    });
  });

  test("a browser spec runs itself, with lint and typecheck and no unit test", () => {
    expect(testPlan(["e2e/drag.spec.ts"], SOURCES)).toMatchObject({
      static: true,
      unit: NONE,
      e2e: some("e2e/drag.spec.ts"),
      iphone: NONE,
    });
  });

  test("a phone spec or a walk runs in WebKit too", () => {
    expect(testPlan(["e2e/sheet-phone.spec.ts"], SOURCES).iphone).toEqual(
      some("e2e/sheet-phone.spec.ts"),
    );
    expect(testPlan(["e2e/storyboard-01-first-idea.spec.ts"], SOURCES).iphone).toEqual(
      some("e2e/storyboard-01-first-idea.spec.ts"),
    );
  });

  test("a snapshot runs its spec", () => {
    expect(testPlan(["e2e/drag.spec.ts-snapshots/drag-phone.png"], SOURCES).e2e).toEqual(
      some("e2e/drag.spec.ts"),
    );
  });

  test("a helper runs the specs that import it, directly or through other helpers", () => {
    const plan = testPlan(["e2e/motion.ts"], SOURCES);
    expect(plan.e2e).toEqual(
      some(
        "e2e/board.spec.ts",
        "e2e/drag.spec.ts",
        "e2e/storyboard-01-first-idea.spec.ts",
      ),
    );
    expect(plan.iphone).toEqual(some("e2e/storyboard-01-first-idea.spec.ts"));
    // An import without the extension counts too.
    expect(testPlan(["e2e/glide.ts"], SOURCES).e2e).toEqual(
      some("e2e/sheet-phone.spec.ts"),
    );
  });

  test("a file in e2e/ that no spec is found to import runs everything", () => {
    expect(testPlan(["e2e/global-setup.ts"], SOURCES)).toMatchObject({
      unit: ALL,
      e2e: ALL,
      iphone: ALL,
    });
  });

  test("anything else runs everything", () => {
    for (const file of [
      "src/server/route.ts",
      "web/src/App.tsx",
      "package.json",
      "playwright.config.ts",
      "scripts/test-plan.ts",
      "test/fixtures/fake-claude.mjs",
      "osv-scanner.toml",
    ])
      expect(testPlan([file], SOURCES), file).toMatchObject({
        static: true,
        unit: ALL,
        e2e: ALL,
        iphone: ALL,
      });
  });

  test("a diff that can't be read, or holds no file, runs everything", () => {
    expect(testPlan(null, SOURCES)).toEqual(
      everything("the changed files couldn't be read, so everything runs"),
    );
    expect(testPlan([], SOURCES)).toEqual(
      everything("no changed file was found, so everything runs"),
    );
  });

  test("a change of several files runs what each needs, once", () => {
    expect(
      testPlan(
        ["e2e/drag.spec.ts", "e2e/motion.ts", "README.md", "test/route.test.ts"],
        SOURCES,
      ),
    ).toMatchObject({
      static: true,
      unit: ALL,
      e2e: some(
        "e2e/board.spec.ts",
        "e2e/drag.spec.ts",
        "e2e/storyboard-01-first-idea.spec.ts",
      ),
    });
    expect(testPlan(["e2e/drag.spec.ts", "src/server/route.ts"], SOURCES).e2e).toEqual(
      ALL,
    );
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
    expect(suiteCommand(all, "iphone", "1/4")).toEqual([
      "pnpm",
      "test:e2e",
      "--project=iphone",
      "--shard=1/4",
    ]);
    const picked = testPlan(["e2e/sheet-phone.spec.ts", "test/route.test.ts"], SOURCES);
    expect(suiteCommand(picked, "unit", "2/2")).toEqual([
      "pnpm",
      "exec",
      "vitest",
      "related",
      "--run",
      "--passWithNoTests",
      "--shard=2/2",
      "test/route.test.ts",
    ]);
    expect(suiteCommand(picked, "iphone", "1/1")).toEqual([
      "pnpm",
      "test:e2e",
      "--project=iphone",
      "--shard=1/1",
      "--pass-with-no-tests",
      "e2e/sheet-phone.spec.ts",
    ]);
    expect(suiteCommand(testPlan(["e2e/drag.spec.ts"], SOURCES), "unit")).toBeNull();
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
      "linux-install": "true",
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
      "linux-install": "false",
    });
    expect(githubOutputs(testPlan(["README.md"], SOURCES))).toEqual({
      static: "false",
      unit: "true",
      e2e: "false",
      "e2e-shards": "[]",
      iphone: "false",
      "iphone-shards": "[]",
      "claude-code": "false",
      host: "false",
      "linux-install": "false",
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
    // Install, update and uninstall are the Linux install job's (ticket 811): a change to them
    // doesn't run the Host job.
    for (const file of [
      "scripts/install-lib.ts",
      "scripts/update-lib.ts",
      "docs/setup.md",
      "scripts/test-plan.ts",
      "web/src/App.tsx",
    ])
      expect(picks([file]), file).toBe(false);
    expect(picks(null)).toBe(true);
    expect(picks([])).toBe(true);
  });

  test("the Linux install runs only when a change could move install, update or uninstall (ticket 811)", () => {
    const picks = (files: string[] | null) => testPlan(files, SOURCES).linuxInstall;
    for (const file of [
      "scripts/ci-linux-install.sh",
      "test/fixtures/host/tailscale",
      "test/fixtures/host/claude",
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
      "src/server/main.ts",
      "src/server/config.ts",
      "package.json",
      "pnpm-lock.yaml",
      ".github/workflows/ci.yml",
    ])
      expect(picks([file]), file).toBe(true);
    for (const file of ["docs/setup.md", "scripts/test-plan.ts", "web/src/App.tsx"])
      expect(picks([file]), file).toBe(false);
    expect(picks(null)).toBe(true);
    expect(picks([])).toBe(true);
  });

  test("the check against the pinned Claude Code runs only when a change could move it (ticket 412)", () => {
    const picks = (files: string[] | null) => testPlan(files, SOURCES).claudeCode;
    for (const file of [
      "src/server/claude-code.ts",
      "src/server/claude-launch.ts",
      "src/shared/launch-options.ts",
      "scripts/claude-code-check.ts",
      "scripts/claude-code-check-lib.ts",
      ".github/workflows/ci.yml",
    ])
      expect(picks([file]), file).toBe(true);
    expect(picks(["scripts/test-plan.ts"])).toBe(false);
    expect(picks(["src/server/route.ts"])).toBe(false);
    expect(picks(null)).toBe(true);
    expect(picks([])).toBe(true);
  });

  test("the picked browser specs are split across up to four shards, by how many there are", () => {
    /** Made-up sources with `count` specs that import one helper. */
    const using = (count: number): TestSources => ({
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
    expect(shards(1)).toBe('["1/1"]');
    expect(shards(10)).toBe('["1/1"]');
    expect(shards(11)).toBe('["1/2","2/2"]');
    expect(shards(25)).toBe('["1/3","2/3","3/3"]');
    expect(shards(78)).toBe('["1/4","2/4","3/4","4/4"]');
  });

  test("the run's summary says what was picked and why", () => {
    expect(planSummary(testPlan(["e2e/sheet-phone.spec.ts", "README.md"], SOURCES))).toBe(
      [
        "## Tests picked by the blast radius of the change (ADR 0051)",
        "",
        "- Lint and typecheck: run",
        "- Unit: every test",
        "- Browser: e2e/sheet-phone.spec.ts",
        "- iPhone (WebKit): e2e/sheet-phone.spec.ts",
        "- Pinned Claude Code: skipped",
        "- Host: skipped",
        "- Linux install: skipped",
        "",
        "Why:",
        "",
        "- e2e/sheet-phone.spec.ts: browser, so e2e/sheet-phone.spec.ts",
        "- README.md: docs, so lint and the unit tests",
        "",
      ].join("\n"),
    );
    expect(planSummary(testPlan(["src/server/route.ts"], SOURCES))).toContain(
      "- src/server/route.ts: so everything runs",
    );
  });
});

/**
 * Ticket 312: the pre-push check runs the plan locally. Lint always runs; the browser suite as
 * a whole stays on GitHub, so only the specs the change touched run here. The Owner asked on
 * Dec 12 that a docs-only push run nothing beyond lint, so its unit tests are GitHub's.
 */
describe("the local check (ticket 312)", () => {
  const commands = (files: string[] | null) =>
    localRun(testPlan(files, SOURCES)).steps.map((step) => step.command.join(" "));

  test("a docs-only change runs lint here and leaves the unit tests to GitHub", () => {
    const run = localRun(testPlan(["README.md", "docs/adr/0051-x.md"], SOURCES));
    expect(run.steps.map((step) => step.command.join(" "))).toEqual(["pnpm lint"]);
    expect(run.onGitHub).toEqual(["every unit test"]);
  });

  test("a change to one spec runs lint, typecheck and that spec only", () => {
    expect(commands(["e2e/drag.spec.ts"])).toEqual([
      "pnpm lint",
      "pnpm typecheck",
      "pnpm test:e2e --pass-with-no-tests e2e/drag.spec.ts",
    ]);
  });

  test("a unit test runs here with lint and typecheck", () => {
    expect(commands(["test/route.test.ts"])).toEqual([
      "pnpm lint",
      "pnpm typecheck",
      "pnpm exec vitest related --run --passWithNoTests test/route.test.ts",
    ]);
  });

  test("everything here is lint, typecheck and every unit test, and every browser spec on GitHub", () => {
    const run = localRun(testPlan(["src/server/route.ts"], SOURCES));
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
        "Here: lint, typecheck, every unit test.",
        "On GitHub's run of the pull request: every browser spec.",
      ].join("\n"),
    );
    expect(localSummary(localRun(testPlan(["e2e/drag.spec.ts"], SOURCES)))).toBe(
      "Here: lint, typecheck, browser spec e2e/drag.spec.ts.",
    );
  });
});

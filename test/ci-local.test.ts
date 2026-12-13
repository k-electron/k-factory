import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  type CiStep,
  checkOsvScanner,
  ciComment,
  ciSteps,
  commentRefusal,
  OSV_SCAN_ARGS,
  pinnedOsvScanner,
  runCiLocal,
} from "../scripts/ci-local-lib.ts";
import { suiteCommand, testPlan } from "../scripts/test-plan-lib.ts";

/**
 * Ticket 250: `pnpm ci:local` runs what the CI and OSV-Scanner workflows run, by hand. Since
 * ticket 310 the workflows run on each pull request, as its merge gate, and after each merge
 * to main (ADR 0051).
 */

/** A GitHub Actions expression, `${{ … }}`, as a workflow writes it. */
const expr = (inner: string) => `$\{{ ${inner} }}`;

const SHA = "0123456789abcdef0123456789abcdef01234567";

const VITEST_OUTPUT = `
 ✓ test/route.test.ts (12 tests) 340ms

 Test Files  52 passed (52)
      Tests  418 passed | 3 skipped (421)
   Start at  10:00:00
   Duration  61.20s
`;

const PLAYWRIGHT_OUTPUT = `
Running 121 tests using 2 workers
  ✓   1 [phone] › e2e/board.spec.ts:10:1 › the board shows Ideas (2.1s)
  2 failed
    [phone] › e2e/drag.spec.ts:40:1 › a card drops on a Stop
    [desktop] › e2e/drag.spec.ts:40:1 › a card drops on a Stop
  1 flaky
    [phone] › e2e/sheet.spec.ts:8:1 › the sheet opens
  14 skipped
  104 passed (2.3m)
`;

/** Runs `steps` with each step's outcome given by name, one second per step. */
async function run(outcomes: Record<string, { ok: boolean; output?: string }>) {
  let clock = 0;
  const ran: string[] = [];
  const report = await runCiLocal(
    ciSteps("/repo/.runtime/osv-scanner-v2.7.1/osv-scanner"),
    async (step: CiStep) => {
      ran.push(step.name);
      clock += 1000;
      const outcome = outcomes[step.name] ?? { ok: true };
      return { ok: outcome.ok, output: outcome.output ?? "" };
    },
    () => clock,
  );
  return { report, ran };
}

describe("pnpm ci:local runs what the workflows run (ticket 250)", () => {
  test("every workflow runs on each pull request to main and after each merge (ticket 310)", () => {
    // Every file in the folder, so a workflow added later is held to it too: GitHub CI on a
    // pull request is the merge gate, and main is checked again after the merge (ADR 0051).
    const names = readdirSync(".github/workflows").filter((name) =>
      /\.ya?ml$/.test(name),
    );
    expect(names).toEqual(expect.arrayContaining(["ci.yml", "osv-scanner.yml"]));
    const gate = "pull_request:\n    branches: [main]\n  push:\n    branches: [main]\n";
    const expected: Record<string, string> = {
      "ci.yml": `${gate}  workflow_dispatch:`,
      "osv-scanner.yml": `${gate}  schedule:\n    - cron: "17 6 * * 1" # Mondays, 06:17 UTC\n  workflow_dispatch:`,
    };
    for (const name of names) {
      const workflow = readFileSync(`.github/workflows/${name}`, "utf8");
      // pull_request_target would run a fork's code with the repo's secrets.
      expect(workflow, name).not.toMatch(/pull_request_target/);
      const triggers = workflow.match(/^on:\n((?: {2}.*\n|\n)*)/m)?.[1] ?? "";
      expect(triggers, name).toContain(gate);
      if (name in expected) expect(triggers.trim(), name).toBe(expected[name]);
    }
  });

  test("a new push to a pull request cancels its run, and every run on main finishes (ticket 310)", () => {
    for (const name of ["ci.yml", "osv-scanner.yml"]) {
      const workflow = readFileSync(`.github/workflows/${name}`, "utf8");
      const block = workflow.match(/^concurrency:\n((?: {2}.*\n)*)/m)?.[1] ?? "";
      // One group per pull request; on main, one per commit, so no merge loses its verdict.
      expect(block, name).toContain(
        `group: ${expr("github.workflow")}-${expr("github.event.pull_request.number || github.sha")}`,
      );
      expect(block, name).toContain(
        `cancel-in-progress: ${expr("github.event_name == 'pull_request'")}`,
      );
    }
  });

  test("it runs every check of ci.yml, without the shards that only split them up", () => {
    const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
    const runs = [...workflow.matchAll(/^\s+- run: (.+)$/gm)].map(
      (match) => match[1] ?? "",
    );
    const checks = runs
      .filter((command) => command.startsWith("pnpm "))
      .filter((command) => !command.startsWith("pnpm test:e2e:install"));
    // The suites run through the blast-radius plan (ticket 311), which runs these commands when
    // the change needs everything, as on every run on main.
    const suites = runs.filter((command) =>
      command.startsWith("node scripts/test-plan.ts --github --suite "),
    );
    expect(suites.map((command) => command.match(/--suite (\w+)/)?.[1])).toEqual([
      "unit",
      "e2e",
      "iphone",
    ]);
    const everything = testPlan(null, { unit: {}, e2e: {} });
    const command = (suite: "unit" | "e2e" | "iphone") =>
      (suiteCommand(everything, suite, "1/1") ?? []).filter(
        (arg) => !arg.startsWith("--shard="),
      );
    checks.push(command("unit").join(" "));
    // The e2e and iPhone jobs (ticket 391) split the browser suite by Playwright project:
    // together they are every project, which `pnpm test:e2e` runs.
    const browser = [command("e2e"), command("iphone")];
    expect(browser.flat().filter((arg) => arg.startsWith("--project="))).toEqual([
      "--project=phone",
      "--project=desktop",
      "--project=iphone",
    ]);
    for (const each of browser)
      expect(each.filter((arg) => !arg.startsWith("--project=")).join(" ")).toBe(
        "pnpm test:e2e",
      );
    checks.push("pnpm test:e2e");
    const local = ciSteps("osv-scanner").map((step) =>
      [step.command, ...step.args].join(" "),
    );
    expect(checks).toEqual(["pnpm lint", "pnpm typecheck", "pnpm test", "pnpm test:e2e"]);
    for (const check of checks) expect(local).toContain(check);
  });

  test("it scans with the arguments osv-scanner.yml gives the scanner", () => {
    const workflow = readFileSync(".github/workflows/osv-scanner.yml", "utf8");
    const block = workflow.split("scan-args: |-\n")[1] ?? "";
    const args = block
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    expect(args).toEqual(OSV_SCAN_ARGS);
    const osv = ciSteps("/repo/osv-scanner").find((step) => step.name === "osv");
    expect(osv).toEqual({
      name: "osv",
      command: "/repo/osv-scanner",
      args: ["--lockfile=pnpm-lock.yaml"],
    });
  });

  test("it also checks the lockfile matches package.json, as CI's frozen install did", () => {
    expect(ciSteps("osv-scanner")[0]).toEqual({
      name: "lockfile",
      command: "pnpm",
      args: ["install", "--frozen-lockfile", "--lockfile-only"],
    });
  });

  test("when every step passes, the run passes with each step's time and the test counts", async () => {
    const { report, ran } = await run({
      unit: { ok: true, output: VITEST_OUTPUT },
      e2e: { ok: true, output: PLAYWRIGHT_OUTPUT.replace(/ {2}2 failed\n.*\n.*\n/, "") },
    });
    expect(ran).toEqual(["lockfile", "lint", "typecheck", "unit", "e2e", "osv"]);
    expect(report.passed).toBe(true);
    expect(report.ms).toBe(6000);
    expect(report.steps.map((step) => [step.name, step.passed, step.ms])).toEqual([
      ["lockfile", true, 1000],
      ["lint", true, 1000],
      ["typecheck", true, 1000],
      ["unit", true, 1000],
      ["e2e", true, 1000],
      ["osv", true, 1000],
    ]);
    expect(report.steps.find((step) => step.name === "unit")?.tests).toEqual({
      passed: 418,
      skipped: 3,
    });
    expect(report.steps.find((step) => step.name === "e2e")?.tests).toEqual({
      flaky: 1,
      skipped: 14,
      passed: 104,
    });
  });

  test("a failed step fails the run, and the steps after it still run", async () => {
    const { report, ran } = await run({ lint: { ok: false } });
    expect(report.passed).toBe(false);
    expect(ran).toHaveLength(6);
    expect(report.steps.find((step) => step.name === "lint")?.passed).toBe(false);
  });

  test("an OSV finding fails the run", async () => {
    const { report } = await run({
      osv: { ok: false, output: "Total 1 package affected by 1 known vulnerability" },
    });
    expect(report.passed).toBe(false);
  });

  test("a step that can't start fails, with the reason in its output", async () => {
    const report = await runCiLocal(
      ciSteps("osv-scanner"),
      async (step) => {
        if (step.name === "osv") throw new Error("osv-scanner's checksum doesn't match");
        return { ok: true, output: "" };
      },
      () => 0,
    );
    expect(report.passed).toBe(false);
    const osv = report.steps.find((step) => step.name === "osv");
    expect(osv?.passed).toBe(false);
    expect(osv?.output).toContain("checksum doesn't match");
  });

  test("test counts are read through the colours a test runner prints", async () => {
    const esc = String.fromCharCode(27);
    const colored = (text: string) => `${esc}[1m${esc}[32m${text}${esc}[39m${esc}[22m`;
    const { report } = await run({
      unit: {
        ok: true,
        output: `${esc}[2m      Tests ${esc}[22m ${colored("521 passed")}${esc}[90m (521)${esc}[39m\n`,
      },
      e2e: { ok: true, output: `  ${colored("272 passed")} (4.2m)\n` },
    });
    expect(report.steps.find((step) => step.name === "unit")?.tests).toEqual({
      passed: 521,
    });
    expect(report.steps.find((step) => step.name === "e2e")?.tests).toEqual({
      passed: 272,
    });
  });

  test("failed browser tests are counted", async () => {
    const { report } = await run({ e2e: { ok: false, output: PLAYWRIGHT_OUTPUT } });
    expect(report.steps.find((step) => step.name === "e2e")?.tests).toEqual({
      failed: 2,
      flaky: 1,
      skipped: 14,
      passed: 104,
    });
  });
});

describe("the result on the PR (ticket 250)", () => {
  test("the comment names the commit, each step's result and time, and the test counts", async () => {
    const { report } = await run({
      unit: { ok: true, output: VITEST_OUTPUT },
      e2e: { ok: false, output: PLAYWRIGHT_OUTPUT },
    });
    const body = ciComment(SHA, report, "linux x64");
    expect(body).toContain(
      "`pnpm ci:local` failed on 0123456789abcdef0123456789abcdef01234567",
    );
    expect(body).toContain("| lint | `pnpm lint` | passed | 1 s |");
    expect(body).toContain("| e2e | `pnpm test:e2e` | **failed** | 1 s |");
    expect(body).toContain(
      "| osv | `osv-scanner --lockfile=pnpm-lock.yaml` | passed | 1 s |",
    );
    expect(body).toContain("Unit tests: 418 passed, 3 skipped.");
    expect(body).toContain("Browser tests: 2 failed, 1 flaky, 14 skipped, 104 passed.");
    expect(body).toContain("Ran on linux x64 in 6 s.");
    expect(
      body.endsWith("\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_\n"),
    ).toBe(true);
  });

  test("a passing run says passed, and long steps read in minutes", async () => {
    let tick = 0;
    const report = await runCiLocal(
      [{ name: "e2e", command: "pnpm", args: ["test:e2e"] }],
      async () => {
        tick += 185_000;
        return { ok: true, output: "" };
      },
      () => tick,
    );
    const body = ciComment(SHA, report, "darwin arm64");
    expect(body).toContain("`pnpm ci:local` passed on");
    expect(body).toContain("| e2e | `pnpm test:e2e` | passed | 3 min 5 s |");
  });

  test("it refuses to post from a working tree with changes", () => {
    expect(commentRefusal({ pr: 7, dirty: true, head: SHA, prHead: SHA })).toBe(
      "the working tree has changes that aren't committed, so the result wouldn't be the commit's",
    );
  });

  test("it refuses to post when HEAD isn't the PR's head commit", () => {
    expect(
      commentRefusal({ pr: 7, dirty: false, head: SHA, prHead: "fedcba9876543210" }),
    ).toBe(
      "HEAD is 0123456 but PR #7's head is fedcba9, so the result wouldn't be the PR's",
    );
  });

  test("a clean checkout on the PR's head may post", () => {
    expect(
      commentRefusal({ pr: 7, dirty: false, head: SHA, prHead: SHA }),
    ).toBeUndefined();
  });
});

describe("the OSV-Scanner binary (ticket 250, PRINCIPLES.md 10)", () => {
  test("its pinned version is the one the workflow's action runs", () => {
    const workflow = readFileSync(".github/workflows/osv-scanner.yml", "utf8");
    const action = workflow.match(/osv-scanner-action@[0-9a-f]{40} # v(\S+)/)?.[1];
    const pins = readFileSync("scripts/osv-scanner.sha256", "utf8");
    expect(pinnedOsvScanner(pins, "linux", "x64").version).toBe(action);
  });

  test("the Host (macOS) and Linux each have a pinned SHA-256", () => {
    const pins = readFileSync("scripts/osv-scanner.sha256", "utf8");
    for (const [platform, arch, asset] of [
      ["darwin", "arm64", "osv-scanner_darwin_arm64"],
      ["darwin", "x64", "osv-scanner_darwin_amd64"],
      ["linux", "x64", "osv-scanner_linux_amd64"],
      ["linux", "arm64", "osv-scanner_linux_arm64"],
    ] as const) {
      const pin = pinnedOsvScanner(pins, platform, arch);
      expect(pin.asset).toBe(asset);
      expect(pin.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  test("another machine has no pin, so nothing is fetched or run there", () => {
    const pins = readFileSync("scripts/osv-scanner.sha256", "utf8");
    expect(() => pinnedOsvScanner(pins, "win32", "x64")).toThrow(
      "no pinned OSV-Scanner for win32 x64",
    );
  });

  test("a binary whose checksum matches its pin may run", () => {
    const binary = join(mkdtempSync(join(tmpdir(), "kf-osv-")), "osv-scanner");
    writeFileSync(binary, "scanner");
    // sha256("scanner"), worked out with `printf scanner | sha256sum`.
    const sum = "6105d8625ada3c9bf514062b5696e9d7aa11e4b5e2c3d8629713f0bf2e45f6fd";
    expect(() => checkOsvScanner(binary, sum)).not.toThrow();
  });

  test("a binary whose checksum doesn't match never runs", () => {
    const binary = join(mkdtempSync(join(tmpdir(), "kf-osv-")), "osv-scanner");
    writeFileSync(binary, "tampered");
    expect(() => checkOsvScanner(binary, "0".repeat(64))).toThrow(
      "doesn't match its pinned SHA-256",
    );
  });

  test("a missing binary says how to fetch it", () => {
    expect(() => checkOsvScanner("/nowhere/osv-scanner", "0".repeat(64))).toThrow(
      "run scripts/bootstrap.sh",
    );
  });
});

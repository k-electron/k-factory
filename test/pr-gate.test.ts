import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import {
  GATE_WORKFLOWS,
  type GateIo,
  gateVerdict,
  type WorkflowRun,
  waitForGate,
} from "../scripts/pr-gate-lib.ts";
import { gitEnv } from "../src/server/git-env.ts";

/**
 * Ticket 313: `pnpm pr:gate <PR>` waits for the pull request's CI and OSV-Scanner verdict on its
 * head commit, and exits 0 only when both pass, so an agent gates a merge with a script in the
 * repo (ADR 0051). The decision is this pure function; the polling around it is thin.
 */

const HEAD = "0123456789abcdef0123456789abcdef01234567";
const OLD = "fedcba9876543210fedcba9876543210fedcba98";

let nextId = 1;
function run(
  workflow: "ci.yml" | "osv-scanner.yml",
  outcome: "success" | "failure" | "cancelled" | "timed_out" | "in_progress" | "queued",
  extra: Partial<WorkflowRun> = {},
): WorkflowRun {
  const id = nextId++;
  const done = outcome !== "in_progress" && outcome !== "queued";
  return {
    id,
    name: workflow === "ci.yml" ? "CI" : "OSV-Scanner",
    path: `.github/workflows/${workflow}`,
    event: "pull_request",
    head_sha: HEAD,
    status: done ? "completed" : outcome,
    conclusion: done ? outcome : null,
    html_url: `https://github.example.test/runs/${id}`,
    created_at: `2026-12-12T21:${String(10 + id).padStart(2, "0")}:00Z`,
    ...extra,
  };
}

describe("pnpm pr:gate's verdict on a PR's head commit (ticket 313)", () => {
  test("gates on the CI and OSV-Scanner workflows", () => {
    expect(GATE_WORKFLOWS).toEqual({
      ".github/workflows/ci.yml": "CI",
      ".github/workflows/osv-scanner.yml": "OSV-Scanner",
    });
  });

  test("passes when both workflows passed, and names each with its link", () => {
    const ci = run("ci.yml", "success");
    const osv = run("osv-scanner.yml", "success");
    const verdict = gateVerdict([ci, osv], HEAD);
    expect(verdict.state).toBe("pass");
    expect(verdict.lines).toEqual([
      `CI: success (${ci.html_url})`,
      `OSV-Scanner: success (${osv.html_url})`,
    ]);
  });

  test("fails when either failed, even while the other still runs", () => {
    const verdict = gateVerdict(
      [run("ci.yml", "in_progress"), run("osv-scanner.yml", "failure")],
      HEAD,
    );
    expect(verdict.state).toBe("fail");
    expect(verdict.lines[1]).toMatch(/^OSV-Scanner: failure \(/);
  });

  test("a CI run cancelled only by a non-blocking iPhone shard, its check a success, passes and names the shard (ticket 603)", () => {
    const ci = run("ci.yml", "cancelled");
    const jobs = (each: WorkflowRun) =>
      each.id === ci.id
        ? [
            { name: "e2e (1/4)", conclusion: "success" },
            { name: "iphone (3/4)", conclusion: "cancelled" },
            { name: "iphone (4/4)", conclusion: "failure" },
            { name: "check", conclusion: "success" },
          ]
        : [];
    const verdict = gateVerdict([ci, run("osv-scanner.yml", "success")], HEAD, jobs);
    expect(verdict.state).toBe("pass");
    expect(verdict.lines[0]).toBe(
      `CI: success but for the non-blocking iphone (3/4) cancelled, iphone (4/4) failure (${ci.html_url})`,
    );
  });

  test("a CI run cancelled with a blocking job cancelled, or with its check not a success, still fails (ticket 603)", () => {
    const ci = run("ci.yml", "cancelled");
    const osv = run("osv-scanner.yml", "success");
    const e2eCancelled = gateVerdict([ci, osv], HEAD, () => [
      { name: "e2e (2/4)", conclusion: "cancelled" },
      { name: "iphone (3/4)", conclusion: "cancelled" },
      { name: "check", conclusion: "success" },
    ]);
    expect(e2eCancelled.state).toBe("fail");
    const checkFailed = gateVerdict([ci, osv], HEAD, () => [
      { name: "iphone (3/4)", conclusion: "cancelled" },
      { name: "check", conclusion: "failure" },
    ]);
    expect(checkFailed.state).toBe("fail");
    expect(checkFailed.lines[0]).toMatch(/^CI: cancelled \(/);
  });

  test("a CI run failed by a job GitHub cancelled with no runner says so, and still fails (ticket 608)", () => {
    const ci = run("ci.yml", "failure");
    const verdict = gateVerdict([ci, run("osv-scanner.yml", "success")], HEAD, (each) =>
      each.id === ci.id
        ? [
            { name: "e2e (1/4)", conclusion: "success", runner_name: "GitHub Actions 7" },
            { name: "macOS Host", conclusion: "cancelled", runner_name: "" },
            { name: "check", conclusion: "failure", runner_name: "GitHub Actions 9" },
          ]
        : [],
    );
    expect(verdict.state).toBe("fail");
    expect(verdict.lines[0]).toBe(
      `CI: failure; macOS Host got no runner, so GitHub cancelled it before it started: GitHub's queue, not the change (ticket 608) (${ci.html_url})`,
    );
  });

  test("a job cancelled once it had a runner is a plain failure, named as before (ticket 608)", () => {
    const ci = run("ci.yml", "failure");
    const verdict = gateVerdict([ci, run("osv-scanner.yml", "success")], HEAD, () => [
      { name: "macOS Host", conclusion: "cancelled", runner_name: "GitHub Actions 3" },
      { name: "check", conclusion: "failure", runner_name: "GitHub Actions 9" },
    ]);
    expect(verdict.lines[0]).toBe(`CI: failure (${ci.html_url})`);
  });

  test("fails on a cancelled run", () => {
    const verdict = gateVerdict(
      [run("ci.yml", "cancelled"), run("osv-scanner.yml", "success")],
      HEAD,
    );
    expect(verdict.state).toBe("fail");
    expect(verdict.lines[0]).toMatch(/^CI: cancelled \(/);
  });

  test("waits while either is queued or running", () => {
    for (const waiting of ["queued", "in_progress"] as const) {
      const verdict = gateVerdict(
        [run("ci.yml", waiting), run("osv-scanner.yml", "success")],
        HEAD,
      );
      expect(verdict.state).toBe("running");
      expect(verdict.lines[0]).toMatch(new RegExp(`^CI: ${waiting} \\(`));
    }
  });

  test("says which workflow has no run on the head commit from the pull request", () => {
    const verdict = gateVerdict(
      [
        run("ci.yml", "success"),
        // Not the PR's head, and not from the pull request: neither counts.
        run("osv-scanner.yml", "success", { head_sha: OLD }),
        run("osv-scanner.yml", "success", { event: "workflow_dispatch" }),
      ],
      HEAD,
    );
    expect(verdict.state).toBe("none");
    expect(verdict.lines[1]).toBe("OSV-Scanner: no run from the pull request on 0123456");
  });

  test("a newer run for the same commit wins over an older one", () => {
    const failed = run("ci.yml", "failure", { created_at: "2026-12-12T21:00:00Z" });
    const passed = run("ci.yml", "success", { created_at: "2026-12-12T21:30:00Z" });
    const osv = run("osv-scanner.yml", "success");
    expect(gateVerdict([passed, failed, osv], HEAD).state).toBe("pass");
    const rerun = run("ci.yml", "in_progress", { created_at: "2026-12-12T21:40:00Z" });
    expect(gateVerdict([passed, failed, rerun, osv], HEAD).state).toBe("running");
  });
});

/**
 * A made-up GitHub for the wait: what the PR's head is and which runs GitHub lists, at each
 * moment of a clock that only moves when the gate sleeps between polls.
 */
function fakeGitHub(at: {
  head?: (ms: number) => string;
  runs: (ms: number) => WorkflowRun[];
  jobs?: (runId: number) => { name: string; conclusion: string | null }[];
}): GateIo & { printed: string[] } {
  let clock = 0;
  const printed: string[] = [];
  return {
    head: () => (at.head ?? (() => HEAD))(clock),
    runs: (sha) => at.runs(clock).filter((each) => each.head_sha === sha),
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
    log: (line) => printed.push(line),
    jobs: (runId) => at.jobs?.(runId) ?? [],
    printed,
  };
}

describe("pnpm pr:gate waits for the verdict on the PR's head commit (ticket 313)", () => {
  test("exits 0 once both workflows pass on the head commit", async () => {
    const github = fakeGitHub({
      runs: (ms) =>
        ms < 60_000
          ? [run("ci.yml", "in_progress"), run("osv-scanner.yml", "queued")]
          : [run("ci.yml", "success"), run("osv-scanner.yml", "success")],
    });
    expect(await waitForGate(314, github)).toEqual({ code: 0 });
  });

  test("a push to the PR while it waits ends the wait with exit 1: the PR moved on", async () => {
    const NEW = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const github = fakeGitHub({
      // The PR moves on at the same moment the runs on its old head pass.
      head: (ms) => (ms < 60_000 ? HEAD : NEW),
      runs: (ms) =>
        ms < 60_000
          ? [run("ci.yml", "in_progress"), run("osv-scanner.yml", "in_progress")]
          : [run("ci.yml", "success"), run("osv-scanner.yml", "success")],
    });
    const end = await waitForGate(314, github);
    expect(end.code).toBe(1);
    expect(end.message).toBe(
      "PR #314 moved on from 0123456 to aaaaaaa while the gate waited; run pnpm pr:gate 314 again for its new head",
    );
  });

  test("a run that ended in anything but success exits 1, saying it did not succeed and how it ended", async () => {
    const github = fakeGitHub({
      runs: () => [run("ci.yml", "timed_out"), run("osv-scanner.yml", "cancelled")],
    });
    expect(await waitForGate(314, github)).toEqual({
      code: 1,
      message: "CI did not succeed (timed_out); OSV-Scanner did not succeed (cancelled)",
    });
  });

  test("a CI run cancelled only by an iPhone shard exits 0, asking GitHub for its jobs (ticket 603)", async () => {
    const ci = run("ci.yml", "cancelled");
    const github = fakeGitHub({
      runs: () => [ci, run("osv-scanner.yml", "success")],
      jobs: (runId) =>
        runId === ci.id
          ? [
              { name: "iphone (3/4)", conclusion: "cancelled" },
              { name: "check", conclusion: "success" },
            ]
          : [],
    });
    expect(await waitForGate(601, github)).toEqual({ code: 0 });
  });

  test("a workflow with no run after 2 minutes ends the wait with exit 2, though the other still runs", async () => {
    const github = fakeGitHub({ runs: () => [run("ci.yml", "in_progress")] });
    const end = await waitForGate(314, github);
    expect(end).toEqual({
      code: 2,
      message:
        "OSV-Scanner has no run from the pull request on 0123456 after 2 minutes; a PR opened before GitHub CI ran on pull requests needs a push to start one",
    });
    expect(github.now()).toBe(2 * 60_000);
  });
});

/** What `execFileSync("gh", …)` throws when gh exits non-zero, with what gh printed. */
function ghExited(status: number, stderr: string): Error {
  return Object.assign(new Error(`Command failed: gh api\n${stderr}`), {
    status,
    stderr,
  });
}

describe("pnpm pr:gate says why when gh can't answer (ticket 313)", () => {
  const cases: [string, Error, number, string][] = [
    [
      "gh isn't installed",
      Object.assign(new Error("spawnSync gh ENOENT"), { code: "ENOENT" }),
      3,
      "gh, the GitHub CLI, isn't installed or isn't on PATH",
    ],
    [
      "gh isn't signed in",
      ghExited(
        4,
        "To get started with GitHub CLI, please run:  gh auth login\nAlternatively, populate the GH_TOKEN environment variable with a GitHub API authentication token.\n",
      ),
      3,
      "gh isn't signed in to GitHub: run gh auth login",
    ],
    [
      "gh's token was refused",
      ghExited(1, "gh: Bad credentials (HTTP 401)\n"),
      3,
      "gh isn't signed in to GitHub: run gh auth login",
    ],
    [
      "GitHub can't be reached",
      ghExited(
        1,
        "error connecting to api.github.example.test\ncheck your internet connection or https://status.example.test\n",
      ),
      3,
      "couldn't reach GitHub: error connecting to api.github.example.test",
    ],
    [
      "GitHub answers with an error",
      ghExited(1, "gh: Server Error (HTTP 502)\n"),
      3,
      "gh failed: gh: Server Error (HTTP 502)",
    ],
    [
      "there is no such pull request",
      ghExited(1, "gh: Not Found (HTTP 404)\n"),
      4,
      "no pull request #314 in this checkout's GitHub repository",
    ],
  ];

  for (const [when, error, code, message] of cases)
    test(`when ${when}, it exits ${code} and says so`, async () => {
      const github = fakeGitHub({ runs: () => [] });
      github.head = () => {
        throw error;
      };
      expect(await waitForGate(314, github)).toEqual({ code, message });
    });

  test("gh failing on a later poll ends the wait the same way", async () => {
    const github = fakeGitHub({
      runs: (ms) => {
        if (ms >= 60_000)
          throw ghExited(1, "error connecting to api.github.example.test\n");
        return [run("ci.yml", "in_progress"), run("osv-scanner.yml", "in_progress")];
      },
    });
    expect(await waitForGate(314, github)).toEqual({
      code: 3,
      message: "couldn't reach GitHub: error connecting to api.github.example.test",
    });
  });
});

describe("pnpm pr:gate's exit codes from the command line (ticket 313)", () => {
  const root = resolve(import.meta.dirname, "..");
  const gate = (args: string[], env: NodeJS.ProcessEnv = {}) =>
    spawnSync(process.execPath, ["scripts/pr-gate.ts", ...args], {
      cwd: root,
      env: gitEnv(env),
      encoding: "utf8",
    });

  test("a bad argument exits 4 with the usage", () => {
    for (const args of [[], ["abc"], ["0"], ["3.5"]]) {
      const result = gate(args);
      expect(result.status).toBe(4);
      expect(result.stderr).toBe(
        `pr:gate: usage: pnpm pr:gate <PR>, a pull request number, not "${args[0] ?? ""}"\n`,
      );
    }
  });

  test("with no gh to run, it exits 3 and says so, with no stack trace", () => {
    const result = gate(["314"], { PATH: "/nonexistent" });
    expect(result.status).toBe(3);
    expect(result.stderr).toBe(
      "pr:gate: gh, the GitHub CLI, isn't installed or isn't on PATH\n",
    );
  });
});

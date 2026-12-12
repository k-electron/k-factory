import { describe, expect, test } from "vitest";
import {
  GATE_WORKFLOWS,
  type GateIo,
  gateVerdict,
  type WorkflowRun,
  waitForGate,
} from "../scripts/pr-gate-lib.ts";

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
  outcome: "success" | "failure" | "cancelled" | "in_progress" | "queued",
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
    expect(GATE_WORKFLOWS).toEqual([
      ".github/workflows/ci.yml",
      ".github/workflows/osv-scanner.yml",
    ]);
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

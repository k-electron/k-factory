/**
 * The stand-in for Claude Code answers the way the Host job's Session runs it (tickets 527 and
 * 676, scripts/ci-host.sh), so a failure there is k-factory's.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { versionOf } from "../src/server/claude-code.ts";

const host = resolve("test/fixtures/host");
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-host-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

test("the Claude Code stand-in answers its version", () => {
  const printed = execFileSync(join(host, "claude"), ["--version"], { encoding: "utf8" });
  expect(versionOf(printed)).toBe("0.0.0");
});

test("the Claude Code stand-in runs a Session under the checkout's own Node, on any OS (tickets 527 and 676)", async () => {
  // A made-up home with no Node in it: the stand-in finds the checkout's own, not one under a
  // Mac's ~/Library.
  mkdirSync(join(dir, "home"), { recursive: true });
  const socket = `kf-host-claude-${process.pid}`;
  const log = join(dir, "claude-log");
  try {
    execFileSync("tmux", [
      "-L",
      socket,
      "new-session",
      "-d",
      "-s",
      "s",
      "-x",
      "80",
      "-y",
      "20",
      "--",
      "env",
      `HOME=${join(dir, "home")}`,
      `KF_TEST_LOG=${log}`,
      join(host, "claude"),
      "--session-id",
      "00000000-0000-4000-8000-000000000001",
    ]);
    const screen = () =>
      execFileSync("tmux", ["-L", socket, "capture-pane", "-p", "-t", "s"], {
        encoding: "utf8",
      });
    await expect.poll(screen, { timeout: 10_000 }).toContain("fake claude ready");
  } finally {
    execFileSync("tmux", ["-L", socket, "kill-server"]);
  }
});

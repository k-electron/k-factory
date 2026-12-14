import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { readLaunches } from "./fixtures/launch-log.ts";

/**
 * Ticket 383: tests read the stand-in `claude`'s launch log while a launch may still be writing
 * it. A launch appears whole, so a reader that sees a launch sees every part of it.
 */
let log: string;

beforeEach(() => {
  log = mkdtempSync(join(tmpdir(), "kf-launch-log-"));
});

afterEach(() => {
  rmSync(log, { recursive: true, force: true });
});

/**
 * Launches the stand-in in `folder`, logging there, with `args` and both of its settings on. It
 * has no terminal here, so it ends once it has recorded its launch.
 */
function launch(folder: string, args: string[]): Promise<void> {
  return new Promise((done, failed) => {
    const child = spawn(
      process.execPath,
      [resolve("test/fixtures/fake-claude.mjs"), ...args],
      {
        cwd: folder,
        env: {
          ...process.env,
          KF_TEST_LOG: folder,
          CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "1",
          CLAUDE_CODE_NO_FLICKER: "1",
        },
        stdio: "ignore",
      },
    );
    child.on("error", failed);
    child.on("exit", () => done());
  });
}

test("reading the launch log while the stand-in starts always sees whole launches", async () => {
  // Long arguments make each launch's record long enough to write that a reader polling between
  // them would land inside one if it could. Each launch is cleared once it has been read whole,
  // so a poll stays quick and lands often.
  // About 600 KB in all, inside macOS's 1 MiB for a program's arguments and environment
  // (ticket 389).
  const args = Array.from({ length: 6 }, (_, n) => `${n}:${"x".repeat(100_000)}`);
  const folder = log;
  let launches = 20;
  let launching = true;
  const stopped = () => {
    launching = false;
  };
  const launcher = (async () => {
    while (launches-- > 0) await launch(folder, args);
  })();
  launcher.then(stopped, stopped);
  const wholeLaunches = new Set<number>();
  const readWhole = () => {
    for (const launch of readLaunches(folder)) {
      expect(launch.args).toHaveLength(args.length);
      expect(launch.cwd).not.toBe("");
      expect(launch.advisorDisabled).toBe("1");
      expect(launch.noFlicker).toBe("1");
      wholeLaunches.add(launch.pid);
      for (const file of readdirSync(folder)) {
        if (file.startsWith(`${launch.pid}.`)) rmSync(join(folder, file));
      }
    }
  };
  try {
    while (launching) {
      readWhole();
      await new Promise((done) => setImmediate(done));
    }
  } finally {
    // A failed read stops the launches, so none outlives the test.
    launches = 0;
    await launcher;
  }
  readWhole();
  expect(wholeLaunches.size).toBe(20);
}, 60_000);

test("a launch leaves only its own record in the log", async () => {
  await launch(log, ["--session-id", "made-up-conversation"]);
  const files = readdirSync(log).map((file) => file.replace(/^\d+/, "<pid>"));
  expect(files.sort()).toEqual([
    "<pid>.advisor",
    "<pid>.args",
    "<pid>.cwd",
    "<pid>.noflicker",
  ]);
});

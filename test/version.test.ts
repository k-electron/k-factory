import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import {
  markStep,
  readLastUpdate,
  readUpdating,
  recordUpdate,
  runningCommit,
} from "../src/server/version.ts";
import { lastUpdateWords, progressOf, runningWords } from "../web/src/version.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

describe("the last update's record", () => {
  test("reads back as the update wrote it", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "kf-version-"));
    const record = {
      at: 1_765_000_000_000,
      outcome: "failed" as const,
      from: "abc1234",
      to: "def5678",
      reason: "the new version did not build or pass its tests",
    };
    recordUpdate(dataDir, record);
    expect(readLastUpdate(dataDir)).toEqual(record);
  });

  test("is none before any update ran, or when the file doesn't parse", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "kf-version-"));
    expect(readLastUpdate(dataDir)).toBeNull();
    writeFileSync(join(dataDir, "last-update.json"), "{not json");
    expect(readLastUpdate(dataDir)).toBeNull();
  });

  test("makes the data folder when there is none yet", () => {
    const dataDir = join(mkdtempSync(join(tmpdir(), "kf-version-")), "data");
    recordUpdate(dataDir, { at: 1, outcome: "up-to-date", from: "abc1234" });
    expect(readLastUpdate(dataDir)?.outcome).toBe("up-to-date");
  });
});

describe("an update under way (ticket 390)", () => {
  test("is none while no run holds the lock", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "kf-version-"));
    expect(readUpdating(dataDir)).toBeNull();
  });

  test("reads back the step the run said, and when it said it", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "kf-version-"));
    mkdirSync(join(dataDir, "update.lock"));
    markStep(dataDir, "build", 1_765_000_000_000);
    expect(readUpdating(dataDir)).toEqual({ step: "build", since: 1_765_000_000_000 });
  });

  test("is getting main while the run has said nothing yet", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "kf-version-"));
    mkdirSync(join(dataDir, "update.lock"));
    expect(readUpdating(dataDir)?.step).toBe("fetch");
  });

  test("goes with the lock, so an ended run leaves no step behind", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "kf-version-"));
    mkdirSync(join(dataDir, "update.lock"));
    markStep(dataDir, "restart", 1);
    rmSync(join(dataDir, "update.lock"), { recursive: true });
    expect(readUpdating(dataDir)).toBeNull();
  });

  test("marking a step with no run under way writes nothing and never throws", () => {
    const dataDir = mkdtempSync(join(tmpdir(), "kf-version-"));
    expect(() => markStep(dataDir, "fetch", 1)).not.toThrow();
    expect(readUpdating(dataDir)).toBeNull();
  });
});

describe("the running commit", () => {
  test("is the checkout's own: short hash, commit time and subject", () => {
    const root = resolve(import.meta.dirname, "..");
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
    expect(runningCommit(root)).toEqual({
      commit: git("rev-parse", "--short=7", "HEAD"),
      committedAt: Number(git("log", "-1", "--format=%ct")) * 1000,
      subject: git("log", "-1", "--format=%s"),
    });
  });

  test("is none outside a git checkout", () => {
    expect(runningCommit(mkdtempSync(join(tmpdir(), "kf-version-")))).toBeNull();
  });

  test("is the folder's own even when git was pointed elsewhere, as in a git hook", () => {
    const root = resolve(import.meta.dirname, "..");
    const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    const saved = process.env.GIT_DIR;
    process.env.GIT_DIR = gitDir;
    try {
      expect(runningCommit(mkdtempSync(join(tmpdir(), "kf-version-")))).toBeNull();
    } finally {
      if (saved === undefined) delete process.env.GIT_DIR;
      else process.env.GIT_DIR = saved;
    }
  });
});

describe("the Version card's words", () => {
  const now = Date.UTC(2026, 11, 10, 12);

  test("name the running commit, its day and its subject", () => {
    expect(
      runningWords(
        {
          commit: "abc1234",
          committedAt: Date.UTC(2026, 11, 9, 12),
          subject: "Show the version",
        },
        now,
      ),
    ).toBe("abc1234 · 9 Dec · Show the version");
    expect(
      runningWords(
        { commit: "abc1234", committedAt: Date.UTC(2025, 11, 9, 12), subject: "Older" },
        now,
      ),
    ).toBe("abc1234 · 9 Dec 2025 · Older");
    expect(runningWords(null, now)).toBe("Not a git checkout, so no commit to show");
  });

  test("say when no update has run", () => {
    expect(lastUpdateWords(null, now)).toBe("No update has run on this Host yet");
  });

  test("say an up-to-date check and when it ran", () => {
    expect(
      lastUpdateWords(
        { at: now - 12 * MINUTE, outcome: "up-to-date", from: "abc1234" },
        now,
      ),
    ).toBe("Up to date, checked 12 min ago");
  });

  test("say what an update moved from and to", () => {
    expect(
      lastUpdateWords(
        { at: now - 2 * HOUR, outcome: "updated", from: "abc1234", to: "def5678" },
        now,
      ),
    ).toBe("Updated from abc1234 to def5678, 2 h ago");
  });

  test("say why an update failed and what still runs", () => {
    expect(
      lastUpdateWords(
        {
          at: now - 2 * HOUR,
          outcome: "failed",
          from: "abc1234",
          to: "def5678",
          reason: "the new version did not build or pass its tests",
          running: "abc1234",
        },
        now,
      ),
    ).toBe(
      "Update failed 2 h ago: the new version did not build or pass its tests. Still running abc1234",
    );
  });

  test("leave out what still runs when the run couldn't tell", () => {
    expect(
      lastUpdateWords(
        {
          at: now - 2 * HOUR,
          outcome: "failed",
          from: "abc1234",
          to: "def5678",
          reason: "the server did not answer after moving to def5678",
        },
        now,
      ),
    ).toBe("Update failed 2 h ago: the server did not answer after moving to def5678");
  });
});

describe("an Update's Progress (ticket 390)", () => {
  test("names each step and its place among the three", () => {
    expect(progressOf("fetch")).toEqual({ place: 1, words: "Getting main, step 1 of 3" });
    expect(progressOf("build")).toEqual({
      place: 2,
      words: "Building and testing, step 2 of 3",
    });
    expect(progressOf("restart")).toEqual({
      place: 3,
      words: "Starting the new version, step 3 of 3",
    });
  });

  test("going back stays at the last place, and says so", () => {
    expect(progressOf("back")).toEqual({
      place: 3,
      words: "The new version didn't answer, going back",
    });
  });
});

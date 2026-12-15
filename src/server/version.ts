/**
 * What a Host runs and how its last update went (#8, ADR 0019). The hourly `k-factory update`
 * writes its outcome with `recordUpdate`; the server reads it back for Settings.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  RunningCommit,
  UpdateProgress,
  UpdateRecord,
  UpdateStep,
} from "../shared/api.ts";
import { gitEnv } from "./git-env.ts";

const RECORD = "last-update.json";
/** The folder an update run holds while it runs; `k-factory update` makes and removes it. */
export const UPDATE_LOCK = "update.lock";
/** The step the run said last, kept in its lock so it goes with it (ticket 390). */
const STEP = "step.json";

export function recordUpdate(dataDir: string, record: UpdateRecord): void {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(dataDir, RECORD), `${JSON.stringify(record)}\n`);
}

/** The last update's record, or null when none has run or the file doesn't parse. */
export function readLastUpdate(dataDir: string): UpdateRecord | null {
  try {
    return JSON.parse(readFileSync(join(dataDir, RECORD), "utf8")) as UpdateRecord;
  } catch {
    return null;
  }
}

/**
 * Notes the step a run is on, inside its lock. With no run under way it writes nothing, and it
 * never throws: the update goes on without it.
 */
export function markStep(dataDir: string, step: UpdateStep, at: number): void {
  const lock = join(dataDir, UPDATE_LOCK);
  if (!existsSync(lock)) return;
  try {
    writeFileSync(join(lock, STEP), `${JSON.stringify({ step, since: at })}\n`);
  } catch {
    // A step less in Settings.
  }
}

/**
 * The run under way, or null when no run holds the lock. A run that has said nothing yet is
 * getting main, since when its lock was made.
 */
export function readUpdating(dataDir: string): UpdateProgress | null {
  const lock = join(dataDir, UPDATE_LOCK);
  let made: number;
  try {
    made = statSync(lock).mtimeMs;
  } catch {
    return null;
  }
  try {
    return JSON.parse(readFileSync(join(lock, STEP), "utf8")) as UpdateProgress;
  } catch {
    return { step: "fetch", since: Math.round(made) };
  }
}

/** The checkout's own commit, or null outside a git checkout. */
export function runningCommit(appDir: string): RunningCommit | null {
  try {
    const [commit = "", time = "", ...subject] = execFileSync(
      "git",
      ["log", "-1", "--abbrev=7", "--format=%h%n%ct%n%s"],
      {
        cwd: appDir,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        env: gitEnv(),
      },
    )
      .trim()
      .split("\n");
    return { commit, committedAt: Number(time) * 1000, subject: subject.join("\n") };
  } catch {
    return null;
  }
}

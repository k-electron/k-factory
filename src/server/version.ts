/**
 * What a Host runs and how its last update went (#8, ADR 0019). The hourly `k-factory update`
 * writes its outcome with `recordUpdate`; the server reads it back for Settings.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RunningCommit, UpdateRecord } from "../shared/api.ts";

const RECORD = "last-update.json";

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
        env: gitAt(),
      },
    )
      .trim()
      .split("\n");
    return { commit, committedAt: Number(time) * 1000, subject: subject.join("\n") };
  } catch {
    return null;
  }
}

/** This process's environment, less what points git at another repository than its folder. */
function gitAt(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"])
    delete env[name];
  return env;
}

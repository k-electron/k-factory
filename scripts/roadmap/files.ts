/**
 * Where the roadmap dashboard keeps its data, and reading and writing it (ticket 576). The data
 * lives outside the repo's tracked files: in `.data/roadmap` of the clone that runs it (ignored by
 * git, deleted with the clone), or wherever `KF_ROADMAP_DIR` says.
 *
 *   roadmap.json   the document the page reads, rewritten only when its content changes
 *   checked.json   when GitHub was last read, rewritten on every read
 *   builders.json  the builders on each box and what they are doing
 *   state/<box>/   each box's own files: agents' reports, the worktree scan, hook-seen subagents
 *   .cache/        the last read of each issue's sub-issues and blocked-by links
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

/** The clone these scripts run from. */
export const REPO_ROOT = resolve(import.meta.dirname, "..", "..");

/**
 * The dashboard's data folder: `KF_ROADMAP_DIR`, else the one `pnpm roadmap install` was given
 * (kept in `~/.kf-box`, so the hooks and the watcher write there too), else this clone's own.
 */
export function dataDir(env: NodeJS.ProcessEnv = process.env, home = homedir()): string {
  if (env.KF_ROADMAP_DIR) return resolve(env.KF_ROADMAP_DIR);
  const saved = load<{ dir?: unknown }>(join(home, ".kf-box"), {}).dir;
  return typeof saved === "string" && saved
    ? resolve(saved)
    : join(REPO_ROOT, ".data", "roadmap");
}

/** A JSON file's content, or `fallback` when it is missing or can't be read. */
export function load<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return fallback;
  }
}

/** Writes `text` whole: to a file beside it first, then moved over it, so no reader sees half. */
export function writeWhole(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, text);
  renameSync(temporary, path);
}

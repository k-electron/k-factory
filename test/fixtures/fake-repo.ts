import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The repo that the fake GitHub (fake-gh.mjs) keeps in a project folder, for tests to read and
 * change behind k-factory's back, as someone on GitHub would.
 */
export interface FakeIssue {
  number: number;
  title: string;
  body: string;
  state: "open" | "closed";
  /** Why it was closed: "completed" or "not_planned"; null while open. */
  stateReason: string | null;
  labels: string[];
  /** The numbers of its sub-issues, in GitHub's order. */
  subIssues: number[];
  /** The numbers of the issues it is blocked by. */
  blockedBy: number[];
}

export interface FakeRepo {
  nextNumber: number;
  issues: FakeIssue[];
  labels: Array<{ name: string; color: string; description: string }>;
  /** Bumped on every change, so ETags change with it. */
  version: number;
}

export const REPO_FILE = ".fake-github.json";

export function readRepo(folder: string): FakeRepo {
  const file = join(folder, REPO_FILE);
  if (!existsSync(file)) return { nextNumber: 41, issues: [], labels: [], version: 0 };
  return JSON.parse(readFileSync(file, "utf8")) as FakeRepo;
}

/** Changes the repo as someone on GitHub would. */
export function editRepo(folder: string, change: (repo: FakeRepo) => void) {
  const repo = readRepo(folder);
  change(repo);
  repo.version++;
  writeFileSync(join(folder, REPO_FILE), JSON.stringify(repo, null, 2));
}

/** Every run of the fake `gh`: its arguments, folder and the HTTP status it answered with. */
export function ghCalls(
  logDir: string,
): Array<{ args: string[]; cwd: string; status?: number }> {
  try {
    return readFileSync(join(logDir, "gh-calls.jsonl"), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

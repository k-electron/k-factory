import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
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
  /** How its author is related to the repo, as GitHub says; OWNER when missing (#880). */
  authorAssociation?: string;
}

/** A pull request in the fake repo (ticket 456); its body says which issues it closes. */
export interface FakePull {
  number: number;
  title: string;
  body: string;
  state: "open" | "closed";
  merged: boolean;
  /** Its head branch, in the same repo. */
  branch: string;
  /** The check runs on its head commit (ticket 657); none when missing. */
  checks?: FakeCheckRun[];
}

/** A check run as GitHub's check runs list shows one: its status, and once completed, how. */
export interface FakeCheckRun {
  name: string;
  status: string;
  conclusion: string | null;
}

export interface FakeRepo {
  nextNumber: number;
  issues: FakeIssue[];
  /** Missing from a repo file written before pull requests were kept. */
  pulls?: FakePull[];
  labels: Array<{ name: string; color: string; description: string }>;
}

// Also in test/fixtures/fake-gh.mjs, with the empty repo below and the lock: change both together.
export const REPO_FILE = ".fake-github.json";

/**
 * Reads the repo without the lock: every writer replaces the file whole (see writeRepo), so a read
 * sees the repo before or after a change, never a file cut short (ticket 347).
 */
export function readRepo(folder: string): FakeRepo {
  const file = join(folder, REPO_FILE);
  if (!existsSync(file)) return { nextNumber: 41, issues: [], labels: [] };
  return JSON.parse(readFileSync(file, "utf8")) as FakeRepo;
}

/**
 * Changes the repo as someone on GitHub would. It holds the fake's lock while it does, so a gh
 * call running at the same time keeps its change too.
 */
export function editRepo(folder: string, change: (repo: FakeRepo) => void) {
  const lock = join(folder, `${REPO_FILE}.lock`);
  for (;;) {
    try {
      mkdirSync(lock);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
  try {
    const repo = readRepo(folder);
    change(repo);
    writeRepo(folder, repo);
  } finally {
    rmdirSync(lock);
  }
}

/**
 * Writes the repo to a file of its own beside the repo file, then renames it over the repo file,
 * which replaces it in one step. The name keeps the `.fake-github.json` start that tests ignore in
 * git status. fake-gh.mjs writes the same way.
 */
function writeRepo(folder: string, repo: FakeRepo) {
  const file = join(folder, REPO_FILE);
  const written = `${file}.${process.pid}.tmp`;
  writeFileSync(written, JSON.stringify(repo, null, 2));
  renameSync(written, file);
}

/** Opens an Issue on GitHub as someone would, labelled `idea` unless `labels` says otherwise. */
export function addIssue(
  folder: string,
  issue: Partial<Omit<FakeIssue, "number">> & { title: string },
): number {
  let number = 0;
  editRepo(folder, (repo) => {
    number = repo.nextNumber++;
    repo.issues.push({
      body: "",
      state: "open",
      stateReason: null,
      labels: ["idea"],
      subIssues: [],
      blockedBy: [],
      ...issue,
      number,
    });
  });
  return number;
}

/**
 * Opens a pull request as someone would, numbered from the issues' count as GitHub numbers them;
 * its body names the issues it closes, such as "Closes #41".
 */
export function addPull(
  folder: string,
  pull: Partial<Omit<FakePull, "number">> & { title: string; branch: string },
): number {
  let number = 0;
  editRepo(folder, (repo) => {
    number = repo.nextNumber++;
    repo.pulls = [
      ...(repo.pulls ?? []),
      { body: "", state: "open", merged: false, ...pull, number },
    ];
  });
  return number;
}

/** Changes pull request `number` as someone on GitHub would. */
export function editPull(
  folder: string,
  number: number,
  change: (pull: FakePull) => void,
) {
  editRepo(folder, (repo) => {
    const pull = repo.pulls?.find((each) => each.number === number);
    if (!pull) throw new Error(`No pull request #${number}`);
    change(pull);
  });
}

/** Changes Issue `number` as someone on GitHub would. */
export function editIssue(
  folder: string,
  number: number,
  change: (issue: FakeIssue) => void,
) {
  editRepo(folder, (repo) => {
    const issue = repo.issues.find((each) => each.number === number);
    if (!issue) throw new Error(`No Issue #${number}`);
    change(issue);
  });
}

/**
 * Every run of the fake `gh`, in the order they started: its arguments, folder and, once it has
 * answered, the HTTP status it answered with.
 */
export function ghCalls(
  logDir: string,
): Array<{ args: string[]; cwd: string; status?: number }> {
  const statuses = new Map(
    lines<{ id: number; status: number }>(join(logDir, "gh-statuses.jsonl")).map((s) => [
      s.id,
      s.status,
    ]),
  );
  return lines<{ id: number; args: string[]; cwd: string }>(
    join(logDir, "gh-calls.jsonl"),
  ).map(({ id, args, cwd }) => ({ args, cwd, status: statuses.get(id) }));
}

function lines<T>(file: string): T[] {
  try {
    return readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as T);
  } catch {
    return [];
  }
}

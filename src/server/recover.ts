import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { ChangedFile, RecoveredConversation, UnsavedWork } from "../shared/api.ts";
import { isFolder } from "./folders.ts";
import { gitEnv } from "./git-env.ts";
import { issueNumber } from "./github.ts";
import { Refused } from "./sessions.ts";

/**
 * Recover's git side (#152, ADR 0026): what the Workspace folder hasn't committed, and saving all
 * of it to a rescue branch through a throwaway index, so the working tree, the index and the
 * current branch stay exactly as they were.
 */

const run = promisify(execFile);

/** Whether a reported transcript file is still on disk; unknown when none was reported. */
export function transcriptState(path: string): RecoveredConversation["transcript"] {
  if (path === "") return "unknown";
  return existsSync(path) ? "on-disk" : "missing";
}

async function git(
  folder: string,
  args: string[],
  extra: NodeJS.ProcessEnv = {},
): Promise<string> {
  const { stdout } = await run("git", args, {
    cwd: folder,
    env: gitEnv(extra),
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

const NOT_A_CHECKOUT =
  "The Workspace folder isn't a git checkout, so there's nothing git can save";
const FOLDER_MISSING = "The Workspace's folder is missing";

async function isCheckout(folder: string): Promise<boolean> {
  try {
    return (await git(folder, ["rev-parse", "--is-inside-work-tree"])).trim() === "true";
  } catch {
    return false;
  }
}

/** The folder's uncommitted changes, untracked files included and ignored ones left out. */
export async function unsavedWork(folder: string): Promise<UnsavedWork> {
  if (!isFolder(folder)) return { error: FOLDER_MISSING };
  if (!(await isCheckout(folder))) return { error: NOT_A_CHECKOUT };
  try {
    return { files: await changesIn(folder) };
  } catch {
    return { error: "Couldn't read the folder's changes" };
  }
}

/** The folder's changes, paths relative to it; in a repo's subfolder, that subfolder's only. */
async function changesIn(folder: string): Promise<ChangedFile[]> {
  const prefix = (await git(folder, ["rev-parse", "--show-prefix"])).trim();
  const out = await git(folder, [
    "status",
    "--porcelain=v1",
    "-z",
    "--untracked-files=all",
    "--",
    ".",
  ]);
  return parseStatus(out).map((file) => ({
    ...file,
    path: file.path.startsWith(prefix) ? file.path.slice(prefix.length) : file.path,
  }));
}

/**
 * `git status --porcelain=v1 -z`: each entry is `XY path`; a rename or copy is followed by the
 * path it came from, which is skipped.
 */
function parseStatus(out: string): ChangedFile[] {
  const entries = out.split("\0");
  const files: ChangedFile[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] ?? "";
    if (entry.length < 4) continue;
    const code = entry.slice(0, 2);
    const path = entry.slice(3);
    if (code[0] === "R" || code[0] === "C") i++;
    files.push({ path, status: kindOf(code) });
  }
  return files;
}

function kindOf(code: string): ChangedFile["status"] {
  if (code.includes("D")) return "deleted"; // `AD`: a new file, deleted again
  if (code === "??" || code[0] === "A" || code[0] === "R" || code[0] === "C")
    return "new";
  return "modified";
}

/** `rescue/<issue>-<UTC yyyymmdd-hhmmss>`, or `rescue/idea-…` for an Idea without an Issue. */
export function rescueBranch(issue: string, at: Date): string {
  const number = issueNumber(issue) ?? "idea";
  const stamp = at
    .toISOString()
    .replace(/\.\d+Z$/, "")
    .replace(/[-:]/g, "")
    .replace("T", "-");
  return `rescue/${number}-${stamp}`;
}

/**
 * Commits every uncommitted change in `folder`, tracked and untracked, to a new branch named
 * `branch`, on top of HEAD, and returns the branch. A throwaway index holds the commit's tree,
 * so the working tree, the index and HEAD are untouched. The folder's own git identity signs
 * it; a Host with none still saves, as k-factory.
 */
export async function saveToBranch(folder: string, branch: string): Promise<string> {
  if (!isFolder(folder)) throw new Refused(FOLDER_MISSING);
  if (!(await isCheckout(folder))) throw new Refused(NOT_A_CHECKOUT);
  if ((await changesIn(folder)).length === 0) {
    throw new Refused("Nothing to save: the folder has no uncommitted changes");
  }
  const head = await headCommit(folder);
  const scratch = mkdtempSync(join(tmpdir(), "kf-rescue-"));
  const index = { GIT_INDEX_FILE: join(scratch, "index") };
  try {
    if (head) await git(folder, ["read-tree", head], index);
    await git(folder, ["add", "--all", "."], index);
    const tree = (await git(folder, ["write-tree"], index)).trim();
    const commit = (
      await git(
        folder,
        [
          "commit-tree",
          tree,
          ...(head ? ["-p", head] : []),
          "-m",
          "Rescue: unsaved work, saved by k-factory's Recover",
        ],
        await identity(folder),
      )
    ).trim();
    return await newBranch(folder, branch, commit);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * Points a new branch at `commit`: `branch`, or `branch-2`, `branch-3`… when a save in the same
 * second took it. An empty old value makes update-ref refuse a branch that exists.
 */
async function newBranch(
  folder: string,
  branch: string,
  commit: string,
): Promise<string> {
  for (let n = 1; n <= 20; n++) {
    const name = n === 1 ? branch : `${branch}-${n}`;
    try {
      await git(folder, ["update-ref", `refs/heads/${name}`, commit, ""]);
      return name;
    } catch {
      // taken; try the next
    }
  }
  throw new Refused("Couldn't name a rescue branch: try again in a moment");
}

async function headCommit(folder: string): Promise<string | undefined> {
  try {
    return (
      (await git(folder, ["rev-parse", "--verify", "--quiet", "HEAD"])).trim() ||
      undefined
    );
  } catch {
    return undefined; // no commit yet
  }
}

/** Nothing when the folder's git has an identity, else k-factory's, for this commit only. */
async function identity(folder: string): Promise<NodeJS.ProcessEnv> {
  try {
    await git(folder, ["var", "GIT_AUTHOR_IDENT"]);
    await git(folder, ["var", "GIT_COMMITTER_IDENT"]);
    return {};
  } catch {
    const name = "k-factory";
    const email = "k-factory@localhost";
    return {
      GIT_AUTHOR_NAME: name,
      GIT_AUTHOR_EMAIL: email,
      GIT_COMMITTER_NAME: name,
      GIT_COMMITTER_EMAIL: email,
    };
  }
}

import { execFile } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
} from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { gitEnv } from "./git-env.ts";

/**
 * An Idea's own worktree (ticket 655, ADR 0061). Claude Code makes it: k-factory launches it from
 * the Workspace's folder, which the Owner trusts, with `--worktree <name>`, and Claude Code puts
 * the worktree under `.claude/worktrees/<name>/` at the repository's root, on a new branch
 * `worktree-<name>`. k-factory names it, keeps it out of the checkout's untracked files, and
 * removes it once it holds nothing unsaved.
 */

const run = promisify(execFile);

async function git(folder: string, args: string[]): Promise<string> {
  const { stdout } = await run("git", args, { cwd: folder, env: gitEnv() });
  return stdout;
}

/** How long the title part of a name may be, in characters, cut to whole words. */
const SLUG_LENGTH = 40;

/**
 * The worktree's name for an Idea: `idea-`, its Issue's number (or its id's first eight
 * characters when it has none), then its title in lower case, each run of other characters a
 * `-`, cut to whole words within 40 characters.
 */
export function worktreeName(idea: { id: string; issue: string; title: string }): string {
  const number = /(?:^#|\/issues\/)(\d+)$/.exec(idea.issue.trim())?.[1];
  let slug = "";
  for (const word of idea.title.toLowerCase().split(/[^a-z0-9]+/)) {
    if (!word) continue;
    const longer = slug ? `${slug}-${word}` : word;
    if (longer.length > SLUG_LENGTH) break;
    slug = longer;
  }
  return ["idea", number ?? idea.id.slice(0, 8), slug].filter(Boolean).join("-");
}

/** The branch Claude Code makes for the worktree named `name`. */
export function worktreeBranch(name: string): string {
  return `worktree-${name}`;
}

/** Where Claude Code puts the worktree named `name` of the repository at `folder`. */
export function worktreeFolder(folder: string, name: string): string {
  return join(folder, ".claude", "worktrees", name);
}

/**
 * Whether an Idea's worktree can be made from `folder`: it is the top of a git repository's
 * working tree, with a commit to branch from. A subfolder isn't: Claude Code makes worktrees at
 * the repository's root, outside the folder the Owner picked. A repo with no commit yet has
 * nothing to make a worktree from.
 */
export async function canHoldWorktrees(folder: string): Promise<boolean> {
  try {
    const top = (await git(folder, ["rev-parse", "--show-toplevel"])).trim();
    if (realpathSync(top) !== realpathSync(folder)) return false;
    await git(folder, ["rev-parse", "--verify", "-q", "HEAD"]);
    return true;
  } catch {
    return false;
  }
}

const EXCLUDED = "/.claude/worktrees/";

/**
 * Keeps the worktrees out of the checkout's untracked files: adds `/.claude/worktrees/` to the
 * repository's `info/exclude`, git's own local list, once.
 */
export async function excludeWorktrees(folder: string): Promise<void> {
  const path = (await git(folder, ["rev-parse", "--git-path", "info/exclude"])).trim();
  const file = isAbsolute(path) ? path : join(folder, path);
  const lines = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (lines.split("\n").includes(EXCLUDED)) return;
  const separator = lines === "" || lines.endsWith("\n") ? "" : "\n";
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${separator}${EXCLUDED}\n`);
}

/**
 * Removes the worktree named `name` and its branch, but only when it has nothing uncommitted or
 * untracked and every commit on its branch is also on another branch or a remote, merged or
 * pushed, so nothing is lost. Returns whether
 * it went. A worktree already gone counts as removed.
 */
export async function removeIfSettled(folder: string, name: string): Promise<boolean> {
  const at = worktreeFolder(folder, name);
  if (!existsSync(at)) return true;
  try {
    const changes = await git(at, ["status", "--porcelain=v1", "--untracked-files=all"]);
    if (changes !== "") return false;
    const branch = worktreeBranch(name);
    const own = await git(folder, [
      "rev-list",
      branch,
      "--not",
      // Patterns for `--branches` leave out `refs/heads/`.
      `--exclude=${branch}`,
      "--branches",
      "--remotes",
    ]);
    if (own.trim() !== "") return false;
    await git(folder, ["worktree", "remove", at]);
    await git(folder, ["branch", "-D", branch]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Skills setup (ticket 198): whether a Workspace's folder has had `/setup-matt-pocock-skills`,
 * and whether the Host has that skill to offer. Reads only files: no git, no network, so a
 * folder without git, or with a broken one, is read the same.
 */
import { type Dirent, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SkillsSetup } from "../shared/api.ts";
import { isFolder } from "./folders.ts";

export const SETUP_SKILL = "setup-matt-pocock-skills";

/** The heading the skill writes into `CLAUDE.md` or `AGENTS.md`; a deeper one isn't it. */
const HEADING = /^##[ \t]+Agent skills[ \t]*\r?$/m;

/** How deep below `plugins/` a plugin's `skills` folder is looked for. */
const PLUGIN_DEPTH = 6;

/**
 * The Workspace's state, from its folder, whether the skill is on the Host and whether the
 * Owner said Not now. Marks that are there are the truth, so a set-up folder is done whatever
 * else holds; a missing folder or a missing skill leaves nothing to offer.
 */
export function skillsSetup(
  folder: string,
  skillInstalled: boolean,
  declined: boolean,
): SkillsSetup {
  if (!isFolder(folder)) return "unavailable";
  if (isSetUp(folder)) return "done";
  if (!skillInstalled) return "unavailable";
  return declined ? "declined" : "offered";
}

/** Both marks at the folder's root: the `## Agent skills` heading, and the issue tracker doc. */
function isSetUp(folder: string): boolean {
  if (!existsSync(join(folder, "docs", "agents", "issue-tracker.md"))) return false;
  return ["CLAUDE.md", "AGENTS.md"].some((file) =>
    HEADING.test(read(join(folder, file))),
  );
}

function read(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

/**
 * Whether the setup skill is on the Host: among the Owner's own skills in the Claude Code
 * config folder, or in a `skills` folder of an installed plugin.
 */
export function setupSkillInstalled(claudeConfigDir: string): boolean {
  if (existsSync(join(claudeConfigDir, "skills", SETUP_SKILL, "SKILL.md"))) return true;
  return inPlugins(join(claudeConfigDir, "plugins"), PLUGIN_DEPTH);
}

/** Looks through `dir` for a `skills/<SETUP_SKILL>/SKILL.md`, `depth` folders down at most. */
function inPlugins(dir: string, depth: number): boolean {
  if (depth === 0) return false;
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    if (entry.name === "node_modules") continue;
    const path = join(dir, entry.name);
    if (entry.name === "skills" && existsSync(join(path, SETUP_SKILL, "SKILL.md"))) {
      return true;
    }
    if (inPlugins(path, depth - 1)) return true;
  }
  return false;
}

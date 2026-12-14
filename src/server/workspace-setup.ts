/**
 * What Skills setup writes into a Workspace's repo before `/setup-matt-pocock-skills` runs
 * (ticket 531, ADR 0057): only what needs no question, and only what is missing. The skill
 * then asks the Owner the rest in the terminal and writes `docs/agents/` and its section.
 */
import { existsSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Label } from "./stage-label.ts";

/**
 * The five triage roles of Matt Pocock's skills, each label named as the role, as the skill's
 * default vocabulary names them.
 */
export const TRIAGE_LABELS: readonly Label[] = [
  {
    name: "needs-triage",
    color: "fbca04",
    description: "Waiting for a maintainer to evaluate it",
  },
  {
    name: "needs-info",
    color: "d876e3",
    description: "Waiting on the reporter for more",
  },
  {
    name: "ready-for-agent",
    color: "0e8a16",
    description: "Fully specified, ready for an agent",
  },
  { name: "ready-for-human", color: "1d76db", description: "Needs a person to build it" },
  { name: "wontfix", color: "ffffff", description: "Will not be worked on" },
];

/** The file every coding agent reads, written when the repo has no agent file of either name. */
export const AGENTS_FILE = "AGENTS.md";

/** The agent files the skill edits, whichever the repo has. */
const AGENT_FILES = [AGENTS_FILE, "CLAUDE.md"];

/** A short AGENTS.md for the repo called `name`, for the skill to add its section to. */
export function agentsTemplate(name: string): string {
  return [
    `# ${name}`,
    "",
    "Notes for the coding agents that work in this repo.",
    "",
    "The `## Agent skills` section below, added by `/setup-matt-pocock-skills`, says where",
    "issues are tracked, which triage labels they carry and where the domain docs live.",
    "",
  ].join("\n");
}

/**
 * Writes AGENTS.md into `folder` when it has neither AGENTS.md nor CLAUDE.md, so the skill
 * edits it rather than stopping to ask which to create. Never writes over a file: one that
 * appears meanwhile is kept. Says whether it wrote one.
 */
export function writeAgentsFile(folder: string): boolean {
  if (AGENT_FILES.some((file) => existsSync(join(folder, file)))) return false;
  try {
    writeFileSync(join(folder, AGENTS_FILE), agentsTemplate(basename(folder)), {
      flag: "wx",
    });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
}

/**
 * Whether the repo has already named its triage labels in the skill's labels doc: it may use
 * other names, so k-factory makes none of the defaults beside them.
 */
export function triageLabelsNamed(folder: string): boolean {
  return existsSync(join(folder, "docs", "agents", "triage-labels.md"));
}

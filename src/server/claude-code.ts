/**
 * The Claude Code k-factory is checked against, and everything k-factory relies on it to accept
 * (ticket 411, spec 410, ADR 0053). One list, read three ways: a unit test keeps it equal to what
 * a launch passes (`claudeCommand`) and to the skills the default Stage prompts type; the stand-in
 * `claude` in the tests refuses anything outside it; and CI's `claude-code` job checks it against
 * the real program at the pinned version, on GitHub's runner only.
 *
 * To move the pin, change `CLAUDE_CODE_VERSION` in a pull request: the blast-radius plan picks
 * the check for it (CONTRIBUTING.md).
 */

/**
 * The pinned Claude Code release: Claude Code's `stable` channel when it was pinned, and at least
 * three days old, as pnpm's `minimumReleaseAge` asks of every package. It is not a dependency, so
 * no checkout installs it; the Host runs the Owner's own Claude Code (issue 414).
 */
export const CLAUDE_CODE_VERSION = "2.1.332";

/** The npm package CI installs the pinned version from. */
export const CLAUDE_CODE_PACKAGE = "@anthropic-ai/claude-code";

export const CLAUDE_CODE_INPUTS = {
  /**
   * The launch flags (ADR 0006, ADR 0026 for `--resume` and `--session-id`, ADR 0061 for
   * `--worktree`).
   */
  flags: [
    "--model",
    "--effort",
    "--advisor",
    "--session-id",
    "--resume",
    "--settings",
    "--worktree",
  ],
  /** The keys of a launch's `--settings` (ADR 0020, ADR 0027's focus view, ADR 0037). */
  settings: ["hooks", "viewMode", "statusLine"],
  /** The hook events a launch's settings name (ADR 0006's ready hook, ADR 0020, ticket 166). */
  hookEvents: [
    "SessionStart",
    "PermissionRequest",
    "PreToolUse",
    "Elicitation",
    "UserPromptSubmit",
    "PostToolUse",
    "PostToolUseFailure",
    "ElicitationResult",
    "Stop",
    "StopFailure",
  ],
  /** What those hooks match on: tool names (ADR 0020) and an error type (ticket 166). */
  hookMatchers: ["AskUserQuestion", "ExitPlanMode", "rate_limit"],
  /** The variables a Session's launcher sets for Claude Code (advisor off, focus view). */
  environment: ["CLAUDE_CODE_DISABLE_ADVISOR_TOOL", "CLAUDE_CODE_NO_FLICKER"],
  /**
   * The variables Claude Code sets for k-factory's hooks: the file a `SessionStart` hook writes
   * code to, which runs before each Bash command (#527).
   */
  hookVariables: ["CLAUDE_ENV_FILE"],
  /** The skills the default Stage prompts type, by bare name, as `/grill-with-docs`. */
  skills: [
    "diagnosing-bugs",
    "grill-with-docs",
    "implement",
    "implement-spec",
    "prototype",
    "research",
    "retro",
    "to-spec",
    "to-tickets",
    "triage",
    "wayfinder",
  ],
} as const;

/** The version `claude --version` printed, or null. */
export function versionOf(output: string): string | null {
  return output.match(/^(\d+\.\d+\.\d+)/m)?.[1] ?? null;
}

/** Matt Pocock's plugin, which holds those skills, as docs/setup.md installs it. */
export const SKILLS_PLUGIN = "mattpocock-skills@claude-plugins-official";

/**
 * The skills k-factory's own development runs, as AGENTS.md, CLAUDE.md and docs/agents/ name
 * them: in the k-factory Workspace on the Host they come from the same plugin, not from a
 * build box's own setup (ticket 528).
 */
export const BUILD_SKILLS = [
  "code-review",
  "domain-modeling",
  "grill-with-docs",
  "implement",
  "implement-spec",
  "improve-codebase-architecture",
  "tdd",
  "to-spec",
  "to-tickets",
  "triage",
  "wayfinder",
] as const;

/**
 * Every skill the pinned check looks for in the plugin (ADR 0053): the Stages', the build's, and
 * the one Skills setup types (`setup-matt-pocock-skills`, ticket 198).
 */
export const PLUGIN_SKILLS: readonly string[] = [
  ...new Set([...CLAUDE_CODE_INPUTS.skills, ...BUILD_SKILLS, "setup-matt-pocock-skills"]),
].sort();

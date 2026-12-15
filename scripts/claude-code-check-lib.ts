// The pure parts of the check against the pinned Claude Code (ticket 412, spec 410, ADR 0053):
// which runs try the launch flags, how a run's output shows a refused flag, how names are found
// in the program's code and skills in a plugin, and the report. `claude-code-check.ts` installs
// and runs the real program, on GitHub Actions only; these are tested on made-up output
// (test/claude-code-check.test.ts).
import { claudeCommand } from "../src/server/claude-launch.ts";
import {
  CLAUDE_CODE_DEFAULTS,
  LAUNCH_CHOICES,
  LAUNCH_OPTION_NAMES,
  launchFlags,
} from "../src/shared/launch-options.ts";

/** Made-up names, each of which the check must find missing, so a pass means it could see one. */
export const MADE_UP = {
  flag: "--kf-no-such-flag",
  name: "KfNoSuchClaudeCodeName",
  skill: "kf-no-such-skill",
} as const;

/** One run of Claude Code with some launch flags. A control's flag must be turned away. */
export interface FlagProbe {
  name: string;
  args: string[];
  control?: boolean;
}

/** A made-up conversation id, a new one for each probe: Claude Code keeps an id it was given. */
function conversation(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/**
 * The runs that try the launch flags: each value a Stage can give each Launch option, as
 * `launchFlags` passes it; `--session-id`, `--resume` and `--worktree` alone; a whole launch with
 * the real `--settings`, as `claudeCommand` builds it, out of any worktree, so nothing stops it
 * before the settings; and the made-up flag.
 */
export function flagProbes(): FlagProbe[] {
  const probes: FlagProbe[] = [];
  for (const option of LAUNCH_OPTION_NAMES) {
    for (const choice of LAUNCH_CHOICES[option]) {
      const args = launchFlags({ ...CLAUDE_CODE_DEFAULTS, [option]: choice });
      if (args.length > 0) probes.push({ name: args.join(" "), args });
    }
  }
  probes.push({ name: "--session-id", args: ["--session-id", conversation(1)] });
  probes.push({ name: "--resume", args: ["--resume", conversation(2)] });
  // Outside a repository Claude Code takes the flag, then stops: "Can only use --worktree in a
  // git repository". A refused flag would stop it first.
  probes.push({ name: "--worktree", args: ["--worktree", "idea-1-flag-check"] });
  const { args } = claudeCommand(
    "claude",
    { conversationId: conversation(3), resume: false },
    { model: "opus", effort: "high", advisor: "opus" },
    "kf-ready",
    null,
  );
  probes.push({
    name: "a whole launch",
    args: ["--session-id", conversation(3), ...args.slice(args.indexOf("claude") + 1)],
  });
  probes.push({ name: "a made-up flag", args: [MADE_UP.flag, "x"], control: true });
  return probes;
}

/**
 * The line in a run's output where Claude Code refused a flag or a flag's value, or null. It reads
 * its flags before anything else, so a refusal ends the run with one of these.
 */
export function refusal(output: string): string | null {
  return (
    output.match(
      /error: (?:unknown option|option '[^']*' argument|too many arguments|missing required argument)[^\n]*/,
    )?.[0] ?? null
  );
}

const WORD = /[A-Za-z0-9_$]/;

/** Which of `names` appear in `code` as whole words. */
export function findNames(code: Uint8Array, names: readonly string[]): Set<string> {
  const buffer = Buffer.from(code.buffer, code.byteOffset, code.byteLength);
  const found = new Set<string>();
  for (const name of names) {
    for (let at = buffer.indexOf(name); at >= 0; at = buffer.indexOf(name, at + 1)) {
      const before = at > 0 ? String.fromCharCode(buffer[at - 1] ?? 0) : "";
      const after = String.fromCharCode(buffer[at + name.length] ?? 0);
      if (!WORD.test(before) && !WORD.test(after)) {
        found.add(name);
        break;
      }
    }
  }
  return found;
}

/**
 * The skills of `plugin` (`name@marketplace`) named by the `SKILL.md` files among `paths`: those
 * under a `skills/` folder in Claude Code's copy of that plugin, where it installs it. The
 * marketplace's own copy holds other plugins' skills, which don't count.
 */
export function skillsIn(plugin: string, paths: readonly string[]): Set<string> {
  const [name, marketplace] = plugin.split("@");
  const installed = `/plugins/cache/${marketplace}/${name}/`;
  return new Set(
    paths
      .filter((path) => path.includes(installed))
      .flatMap(
        (path) =>
          path.match(/(?:^|\/)skills\/(?:[^/]+\/)*?([^/]+)\/SKILL\.md$/)?.[1] ?? [],
      ),
  );
}

/** One thing checked. */
export interface CheckResult {
  what: string;
  ok: boolean;
  detail: string;
}

/** Whether every check passed, and a Markdown summary naming each that didn't. */
export function report(results: readonly CheckResult[]): {
  passed: boolean;
  summary: string;
} {
  const failed = results.filter((result) => !result.ok);
  return {
    passed: failed.length === 0,
    summary: [
      "## The pinned Claude Code (ADR 0053)",
      "",
      `${results.length - failed.length} of ${results.length} checks passed.`,
      ...(failed.length > 0
        ? ["", "Failed:", "", ...failed.map((each) => `- ${each.what}: ${each.detail}`)]
        : []),
      "",
    ].join("\n"),
  };
}

/**
 * The `statusLine` every launch passes in its `--settings` (ticket 166, ADR 0037). Claude Code
 * runs it at start, after each reply, after `/compact` and when a usage window resets, with
 * its JSON on stdin: the only documented source of a Session's context fill and the plan's
 * usage. The command puts that JSON in its pane's options, where k-factory's poll reads it, as
 * it reads what the hooks set. Nothing in the pane talks to k-factory over the network.
 *
 * A `statusLine` in `--settings` replaces the Owner's own, so the command then runs the Owner's
 * own status line command on the same input and prints what it prints.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STATUS_AT_OPTION, STATUS_OPTION } from "./tmux.ts";

/** The Owner's own `statusLine` setting, as Claude Code would have run it. */
export interface OwnerStatusLine {
  command: string;
  padding?: number;
  refreshInterval?: number;
}

/**
 * The status line Claude Code would run in `folder` without k-factory's: the Workspace's local
 * settings, then its shared ones, then the Owner's user settings, as Claude Code ranks them.
 * Null when none has a command. A file that can't be read or parsed counts as none.
 */
export function ownerStatusLine(
  claudeConfigDir: string,
  folder: string,
): OwnerStatusLine | null {
  const files = [
    join(folder, ".claude", "settings.local.json"),
    join(folder, ".claude", "settings.json"),
    join(claudeConfigDir, "settings.json"),
  ];
  for (const file of files) {
    const found = statusLineIn(file);
    if (found) return found;
  }
  return null;
}

function statusLineIn(file: string): OwnerStatusLine | null {
  let settings: unknown;
  try {
    settings = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
  const line = (settings as { statusLine?: unknown } | null)?.statusLine as
    | Record<string, unknown>
    | undefined;
  if (typeof line?.command !== "string" || line.command.trim() === "") return null;
  return {
    command: line.command,
    ...(typeof line.padding === "number" ? { padding: line.padding } : {}),
    ...(typeof line.refreshInterval === "number"
      ? { refreshInterval: line.refreshInterval }
      : {}),
  };
}

/** `text` as one `sh` word, whatever it holds. */
function shellWord(text: string): string {
  return `'${text.replaceAll("'", `'\\''`)}'`;
}

/**
 * The `statusLine` setting for a launch: k-factory's command, keeping the Owner's padding and
 * refresh interval, since what shows is still theirs.
 *
 * The command keeps its stdin exactly, trailing line breaks included (the `x` stops `$(...)`
 * from dropping them). It puts the JSON, its line breaks taken out, and the second it was read
 * in the pane's options with one tmux call, silently, whatever happens; the JSON goes as an
 * argument, so it can't inject a tmux command. Then it hands the same input to the Owner's own
 * command, under `sh` as Claude Code runs it, and ends with its status, or prints nothing.
 */
export function statusLineSetting(owner: OwnerStatusLine | null): {
  type: "command";
  command: string;
  padding?: number;
  refreshInterval?: number;
} {
  const command = [
    `input=$(cat; printf x); input=\${input%x};`,
    '{ [ -n "$TMUX_PANE" ] &&',
    `tmux set-option -p -t "$TMUX_PANE" ${STATUS_OPTION} "$(printf '%s' "$input" | tr -d '\\r\\n')"`,
    `\\; set-option -p -t "$TMUX_PANE" ${STATUS_AT_OPTION} "$(date +%s)";`,
    "} >/dev/null 2>&1;",
    owner === null
      ? "exit 0"
      : `printf '%s' "$input" | /bin/sh -c ${shellWord(owner.command)}`,
  ].join(" ");
  const { command: _, ...shown } = owner ?? {};
  return { type: "command", command, ...shown };
}

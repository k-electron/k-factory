import {
  disablesAdvisor,
  type LaunchOptions,
  launchFlags,
} from "../shared/launch-options.ts";

/** Which Claude conversation a Session runs, and whether it carries on a saved one. */
export interface Conversation {
  conversationId: string;
  resume: boolean;
}

/**
 * A hook command running `steps` as one line of `sh` that prints nothing and exits 0 whatever
 * happens, as in k-bench: Claude Code adds what a `SessionStart` hook prints to the
 * conversation, and a failing hook must never show in it.
 */
function silentHook(...steps: string[]): string {
  return ["{", ...steps, "} >/dev/null 2>&1; exit 0"].join(" ");
}

/**
 * Claude Code runs this `SessionStart` hook once a conversation starts, on launch and on
 * resume: it is how Claude Code reports it is ready (ADR-0006). It signals the Session's
 * ready channel, which the launcher exports as `KF_READY_CHANNEL`. Bare `tmux` reaches
 * k-factory's socket through `$TMUX`, which tmux sets in the pane. It runs again on `/clear`
 * and the like; by then nothing waits, and the signal does nothing.
 */
const READY_HOOK = silentHook(
  '[ -n "$KF_READY_CHANNEL" ] && tmux wait-for -S "$KF_READY_CHANNEL";',
);

/** The `--settings` every launch passes, for the ready hook. `--resume` doesn't keep them. */
const SETTINGS = JSON.stringify({
  hooks: { SessionStart: [{ hooks: [{ type: "command", command: READY_HOOK }] }] },
});

/**
 * The script a Session's pane runs to start Claude Code, as in k-bench. Arguments, never script
 * text: whether the advisor is off (1 or 0), whether to resume (1 or 0), the conversation id,
 * the ready channel, the program, then its flags. There is no Prompt argument: Claude Code
 * would send it at once, so the Prompt is typed in once Claude Code is ready (ADR-0006).
 *
 * Advisor off sets `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` (see disablesAdvisor).
 *
 * A resume tries `--resume <id>` first. Claude Code saves a conversation only after its first
 * message, so with nothing to resume that fails, and the script starts the conversation with
 * `--session-id <id>` instead (ADR-0001). As in k-bench, any failed resume falls back, since
 * telling "nothing saved" apart would mean reading Claude Code's own files. That can never
 * run one conversation twice: `--session-id` fails on an id that already has a conversation.
 * When a resumed Claude Code fails for another reason, its message stays in the pane above
 * the second one. It runs under `/bin/sh`, the system's POSIX shell, as k-bench does.
 */
const LAUNCHER = `
advisor_off=$1
resume=$2
conversation=$3
export KF_READY_CHANNEL="$4"
program=$5
shift 5
[ "$advisor_off" = 1 ] && export CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1
if [ "$resume" = 1 ]; then
  "$program" --resume "$conversation" "$@" && exit 0
fi
exec "$program" --session-id "$conversation" "$@"
`;

/** The command that starts Claude Code for a Session: a program and its arguments. */
export function claudeCommand(
  program: string,
  conversation: Conversation,
  options: LaunchOptions,
  readyChannel: string,
): { program: string; args: string[] } {
  return {
    program: "/bin/sh",
    args: [
      "-c",
      LAUNCHER,
      "k-factory",
      disablesAdvisor(options) ? "1" : "0",
      conversation.resume ? "1" : "0",
      conversation.conversationId,
      readyChannel,
      program,
      ...launchFlags(options),
      "--settings",
      SETTINGS,
    ],
  };
}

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
 * The script a Session's pane runs to start Claude Code, as in k-bench. Arguments, never script
 * text: whether the advisor is off (1 or 0), whether to resume (1 or 0), the conversation id,
 * the program, then its flags and Prompt.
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
program=$4
shift 4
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
  prompt: string,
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
      program,
      ...launchFlags(options),
      ...(prompt === "" ? [] : [prompt]),
    ],
  };
}

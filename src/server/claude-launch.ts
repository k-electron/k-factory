import { fileURLToPath } from "node:url";
import {
  disablesAdvisor,
  type LaunchOptions,
  launchFlags,
} from "../shared/launch-options.ts";
import { type OwnerStatusLine, statusLineSetting } from "./status-line.ts";
import {
  COMPACTIONS_OPTION,
  CONVERSATION_OPTION,
  EXIT_OPTION,
  FELL_BACK_OPTION,
  LIMITED_NUDGES_OPTION,
  LIMITED_OPTION,
  NUDGES_OPTION,
  SOURCE_OPTION,
  TRANSCRIPT_OPTION,
  WAITING_OPTION,
  WORKING_OPTION,
} from "./tmux.ts";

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

/** `text` as one single-quoted word of `sh`. */
function shQuote(text: string): string {
  return `'${text.replaceAll("'", "'\\''")}'`;
}

/** The checkout this server runs from, its own Node and packages inside it (#618). */
const CHECKOUT = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");

/**
 * This `SessionStart` hook keeps the Host out of the project's commands. It writes to
 * `CLAUDE_ENV_FILE`, which Claude Code runs before each Bash command:
 * - an `unset` of `TMUX`, `TMUX_PANE` and `KF_READY_CHANNEL`, so a bare `tmux` there can't
 *   reach k-factory's socket (#527);
 * - the pane's PATH less every folder in `checkout`, so a command finds the Owner's Node and
 *   pnpm, not the Host's own (#618).
 * Claude Code and these hooks keep all of it. It runs again after a resume or `/clear`, and
 * writes the same again.
 */
export function envHook(checkout: string): string {
  const own = shQuote(checkout);
  return silentHook(
    '[ -n "$CLAUDE_ENV_FILE" ] || exit 0;',
    "set -f; kept=; IFS=:;",
    `for dir in $PATH; do case "$dir" in ${own}|${own}/*) ;; *) kept="\${kept:+$kept:}$dir" ;; esac; done;`,
    "unset IFS;",
    'echo "unset TMUX TMUX_PANE KF_READY_CHANNEL" >> "$CLAUDE_ENV_FILE";',
    `printf "export PATH='%s'\\n" "$(printf '%s' "$kept" | sed "s/'/'\\\\\\\\''/g")" >> "$CLAUDE_ENV_FILE";`,
  );
}

/** A `sed` script printing the string value of the JSON key `key` on its one line. */
function sedJsonString(key: string): string {
  return `'s/.*"${key}"[[:space:]]*:[[:space:]]*"\\([^"]*\\)".*/\\1/p'`;
}

/**
 * This `SessionStart` hook records the conversation running in its pane and the transcript
 * file Claude Code keeps it in, as k-bench does: on launch, resume, `/clear`, `/resume` and
 * compaction alike, so the Reading view follows whatever Claude Code is on (#141). It takes
 * `session_id`, `transcript_path` and `source` (startup, resume, clear or compact) from its
 * stdin and sets the pane options in one tmux call, the path empty when there is none, so a
 * path never outlives its conversation. The values go as arguments, so they can't inject a
 * tmux command; the server checks them (`reportedTranscript`).
 */
const CONVERSATION_HOOK = silentHook(
  "input=$(tr -d '\\n');",
  `id=$(printf '%s' "$input" | sed -n ${sedJsonString("session_id")});`,
  `transcript=$(printf '%s' "$input" | sed -n ${sedJsonString("transcript_path")});`,
  `source=$(printf '%s' "$input" | sed -n ${sedJsonString("source")});`,
  '[ -n "$id" ] && [ -n "$TMUX_PANE" ] &&',
  `tmux set-option -p -t "$TMUX_PANE" ${CONVERSATION_OPTION} "$id"`,
  `\\; set-option -p -t "$TMUX_PANE" ${TRANSCRIPT_OPTION} "$transcript"`,
  `\\; set-option -p -t "$TMUX_PANE" ${SOURCE_OPTION} "$source";`,
);

/**
 * Matches the stdin of an event fired inside a subagent, which carries an `agent_id` key, as in
 * k-bench. It can't match inside a value, since JSON escapes a `"` there.
 */
const FROM_A_SUBAGENT = '"agent_id"[[:space:]]*:';
const ON_COMPACTION = '"source"[[:space:]]*:[[:space:]]*"compact"';

/**
 * The hook that marks its own pane Waiting, or clears the mark, unless its stdin matches one of
 * `ignore`. Plain `sh`, no `jq`, silent; the stdin is only ever matched, never written.
 */
function waitingHook(waiting: boolean, ignore: string[]): string {
  const skip = ignore.length
    ? `printf '%s' "$input" | grep -Eq '${ignore.join("|")}'`
    : "false";
  const change = waiting
    ? `tmux set-option -p -t "$TMUX_PANE" ${WAITING_OPTION} 1`
    : `tmux set-option -p -u -t "$TMUX_PANE" ${WAITING_OPTION}`;
  return silentHook(
    // Read whole either way, so Claude Code never writes to a hook that has gone.
    "input=$(tr -d '\\n');",
    `if ${skip}; then :; elif [ -n "$TMUX_PANE" ]; then ${change}; fi;`,
  );
}

/**
 * Which Claude Code hook events start and end Waiting, as k-bench learned them:
 * - Waiting on `PermissionRequest` (it fires as the prompt shows; `Notification` lags about six
 *   seconds), `PreToolUse` for `AskUserQuestion` and `ExitPlanMode`, and `Elicitation` (an MCP
 *   server's question). A subagent's permission prompt or MCP question counts too: it needs
 *   the Owner whoever asked.
 * - Ended on `UserPromptSubmit`, `PostToolUse`, `PostToolUseFailure`, `ElicitationResult`,
 *   `Stop`, `StopFailure`, and `SessionStart` except on compaction, which keeps the turn. A
 *   subagent's events never end it. No hook fires when the Owner denies a tool, so the Owner's
 *   own key ends it too (`TerminalSockets`).
 */
const WAITING_EVENTS: {
  event: string;
  waiting: boolean;
  matcher?: string;
  ignore: string[];
}[] = [
  { event: "PermissionRequest", waiting: true, ignore: [] },
  {
    event: "PreToolUse",
    waiting: true,
    matcher: "AskUserQuestion|ExitPlanMode",
    ignore: [FROM_A_SUBAGENT],
  },
  { event: "Elicitation", waiting: true, ignore: [] },
  ...[
    "UserPromptSubmit",
    "PostToolUse",
    "PostToolUseFailure",
    "ElicitationResult",
    "Stop",
    "StopFailure",
  ].map((event) => ({ event, waiting: false, ignore: [FROM_A_SUBAGENT] })),
  { event: "SessionStart", waiting: false, ignore: [ON_COMPACTION] },
];

/**
 * The hook that marks its own pane's turn (#354, ADR 0059): `1` while Claude Code works on one,
 * `0` once it is the Owner's, unless its stdin matches one of `ignore`. Plain `sh`, as
 * `waitingHook`.
 */
function turnHook(working: boolean, ignore: string[]): string {
  const skip = `printf '%s' "$input" | grep -Eq '${ignore.join("|")}'`;
  return silentHook(
    "input=$(tr -d '\\n');",
    `if ${skip}; then :; elif [ -n "$TMUX_PANE" ]; then tmux set-option -p -t "$TMUX_PANE" ${WORKING_OPTION} ${working ? 1 : 0}; fi;`,
  );
}

/**
 * Which hook events start and end a turn (#354): `UserPromptSubmit` starts one; `Stop` and
 * `StopFailure` end it, and so does `SessionStart` except on compaction, which keeps the turn. A
 * subagent's events never change it. An interrupt fires no hook at the pinned Claude Code, so
 * the Owner's own Escape or Ctrl+C ends a turn too (`TerminalSockets`).
 */
const TURN_EVENTS: { event: string; working: boolean; ignore: string[] }[] = [
  { event: "UserPromptSubmit", working: true, ignore: [FROM_A_SUBAGENT] },
  { event: "Stop", working: false, ignore: [FROM_A_SUBAGENT] },
  { event: "StopFailure", working: false, ignore: [FROM_A_SUBAGENT] },
  { event: "SessionStart", working: false, ignore: [ON_COMPACTION] },
];

/**
 * This hook nudges the server that a turn began or ended (ticket 143): it adds one to its
 * pane's count, with tmux's own arithmetic, so the Reading view refetches even when the
 * transcript file's change went unseen, as the file can trail the screen.
 */
const NUDGE_HOOK = silentHook(
  "cat >/dev/null;",
  `[ -n "$TMUX_PANE" ] && tmux set-option -p -t "$TMUX_PANE" -F ${NUDGES_OPTION} '#{e|+:0#{${NUDGES_OPTION}},1}';`,
);

/**
 * Counts each compaction Claude Code finishes in its pane (ticket 658): `SessionStart` fires
 * with its source `compact` after auto or manual compaction, and a Move that compacts first
 * types its Prompt once the count has moved.
 */
const COMPACTION_HOOK = silentHook(
  "input=$(tr -d '\\n');",
  `if printf '%s' "$input" | grep -Eq '${ON_COMPACTION}' && [ -n "$TMUX_PANE" ]; then tmux set-option -p -t "$TMUX_PANE" -F ${COMPACTIONS_OPTION} '#{e|+:0#{${COMPACTIONS_OPTION}},1}'; fi;`,
);

/** The events that nudge: a message sent, and a turn answered. */
const NUDGE_EVENTS = ["UserPromptSubmit", "Stop"];

/**
 * Marks its own pane with the second its turn stopped on the rate limit (ticket 166), which
 * k-factory reads as the plan being limited until the window resets, and with its nudge count
 * then (ticket 656): a message sent after the stop nudges, so while the count is still that the
 * Session's last turn ended on the limit. `StopFailure` matches on the error type.
 */
const RATE_LIMIT_HOOK = silentHook(
  "cat >/dev/null;",
  `[ -n "$TMUX_PANE" ] && tmux set-option -p -t "$TMUX_PANE" ${LIMITED_OPTION} "$(date +%s)" \\; set-option -p -t "$TMUX_PANE" -F ${LIMITED_NUDGES_OPTION} '0#{${NUDGES_OPTION}}';`,
);

type HookGroup = { matcher?: string; hooks: { type: "command"; command: string }[] };

/**
 * The hooks every launch passes: the ready hook, those that keep Waiting (#5) and the turn
 * (#354), those that nudge the Reading view (ticket 143), and the one that notes a stop on the
 * rate limit (ticket 166).
 */
function hooks(): Record<string, HookGroup[]> {
  const all: Record<string, HookGroup[]> = {
    SessionStart: [
      {
        hooks: [
          { type: "command", command: CONVERSATION_HOOK },
          { type: "command", command: envHook(CHECKOUT) },
          { type: "command", command: READY_HOOK },
          { type: "command", command: COMPACTION_HOOK },
        ],
      },
    ],
  };
  for (const { event, waiting, matcher, ignore } of WAITING_EVENTS) {
    const group: HookGroup = {
      ...(matcher ? { matcher } : {}),
      hooks: [{ type: "command", command: waitingHook(waiting, ignore) }],
    };
    all[event] = [...(all[event] ?? []), group];
  }
  for (const { event, working, ignore } of TURN_EVENTS) {
    all[event] = [
      ...(all[event] ?? []),
      { hooks: [{ type: "command", command: turnHook(working, ignore) }] },
    ];
  }
  for (const event of NUDGE_EVENTS) {
    all[event] = [
      ...(all[event] ?? []),
      { hooks: [{ type: "command", command: NUDGE_HOOK }] },
    ];
  }
  all.StopFailure = [
    ...(all.StopFailure ?? []),
    { matcher: "rate_limit", hooks: [{ type: "command", command: RATE_LIMIT_HOOK }] },
  ];
  return all;
}

/**
 * The `--settings` a launch passes: its hooks, which `--resume` doesn't keep, Claude Code's
 * focus view, which the Owner wants in every Session (#156, ADR 0027), and the status line that
 * feeds the meters, running the Owner's own after it (ticket 166, ADR 0037). Set here, they
 * hold for this launch only; typing `/focus` would save it for every Claude Code the Owner runs.
 */
function settings(ownerStatusLine: OwnerStatusLine | null): string {
  return JSON.stringify({
    hooks: hooks(),
    viewMode: "focus",
    statusLine: statusLineSetting(ownerStatusLine),
  });
}

/**
 * The script a Session's pane runs to start Claude Code, as in k-bench. Arguments, never script
 * text: whether the advisor is off (1 or 0), whether to resume (1 or 0), the conversation id,
 * the ready channel, the program, then its flags. There is no Prompt argument: Claude Code
 * would send it at once, so the Prompt is typed in once Claude Code is ready (ADR-0006).
 *
 * Advisor off sets `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` (see disablesAdvisor). Every launch
 * sets `CLAUDE_CODE_NO_FLICKER=1`: focus view needs Claude Code's fullscreen renderer (#156).
 *
 * A resume tries `--resume <id>` first. Claude Code saves a conversation only after its first
 * message, so with nothing to resume that fails, and the script starts the conversation with
 * `--session-id <id>` instead (ADR-0001). As in k-bench, any failed resume falls back, since
 * telling "nothing saved" apart would mean reading Claude Code's own files. That can never
 * run one conversation twice: `--session-id` fails on an id that already has a conversation.
 * When a resumed Claude Code fails for another reason, its message stays in the pane above
 * the second one. A resume ended by a signal is not retried, so its signal stays the
 * Session's ending (#149). A fallback sets the pane's @kf-fell-back option; if the new
 * conversation then reports itself as a `startup`, the resumed one couldn't be found
 * (#150). It runs under `/bin/sh`, the system's POSIX shell, as k-bench does.
 *
 * Claude Code runs as the script's child, not in its place, so the script can put its exit
 * status in the pane's @kf-exit option once it ends (#149). The script then ends with
 * the same status, so tmux sees it too.
 *
 * It first unsets every `K_FACTORY_*` setting, the Host's port, data folder and login, which a
 * tmux server started by an older Host still hands to new Sessions, so nothing Claude Code
 * runs in the project takes the Host's instance (#527).
 */
const LAUNCHER = `
for name in $(env | sed -n 's/^\\(K_FACTORY_[A-Za-z0-9_]*\\)=.*/\\1/p'); do unset "$name"; done
advisor_off=$1
resume=$2
conversation=$3
export KF_READY_CHANNEL="$4"
export CLAUDE_CODE_NO_FLICKER=1
program=$5
shift 5
[ "$advisor_off" = 1 ] && export CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1
run_claude() {
  "$program" "$@"
  status=$?
  tmux set-option -p -t "$TMUX_PANE" ${EXIT_OPTION} "$status" >/dev/null 2>&1
  return "$status"
}
if [ "$resume" = 1 ]; then
  run_claude --resume "$conversation" "$@"
  status=$?
  # Ended by a signal is not "nothing to resume": that status stands.
  if [ "$status" -eq 0 ] || [ "$status" -gt 128 ]; then exit "$status"; fi
  tmux set-option -p -t "$TMUX_PANE" ${FELL_BACK_OPTION} 1 >/dev/null 2>&1
fi
run_claude --session-id "$conversation" "$@"
`;

/**
 * The command that starts Claude Code for a Session: a program and its arguments.
 * `ownerStatusLine` is the status line the Owner would see without k-factory's. `worktree` names
 * the Idea's worktree, which Claude Code makes or enters from the Workspace's folder, starting
 * or resuming alike (ticket 655, ADR 0061); null runs in the folder itself.
 */
export function claudeCommand(
  program: string,
  conversation: Conversation,
  options: LaunchOptions,
  readyChannel: string,
  ownerStatusLine: OwnerStatusLine | null,
  worktree: string | null = null,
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
      ...(worktree ? ["--worktree", worktree] : []),
      "--settings",
      settings(ownerStatusLine),
    ],
  };
}

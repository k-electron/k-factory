#!/bin/sh
# Stands in for `claude` in the tests: records its arguments, working folder and whether the
# advisor tool is disabled, then records every line typed into it until it is killed. It turns
# on bracketed paste like Claude Code. Like Claude Code, it saves a conversation only once it
# has a first message (a Prompt argument or a typed line): `--resume` fails with exit 1 when
# nothing was saved, and `--session-id` fails with exit 1 on an id that was.
log="$KF_TEST_LOG/$$"
pwd > "$log.cwd"
for arg in "$@"; do printf '%s\0' "$arg"; done > "$log.args"
printf '%s' "${CLAUDE_CODE_DISABLE_ADVISOR_TOOL:-}" > "$log.env"

conversation=""
resume=0
prompt=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --resume) resume=1; conversation=$2; shift 2 ;;
    --session-id) conversation=$2; shift 2 ;;
    --model|--effort|--advisor|--settings) shift 2 ;;
    -*) shift ;;
    *) prompt=$1; shift ;;
  esac
done
saved="$KF_TEST_LOG/conversation-$conversation"
if [ "$resume" = 1 ] && [ ! -e "$saved" ]; then
  echo "No conversation found with session ID: $conversation" >&2
  exit 1
fi
if [ "$resume" = 0 ] && [ -e "$saved" ]; then
  echo "Session ID $conversation is already in use." >&2
  exit 1
fi
[ -n "$prompt" ] && : > "$saved"

printf '\033[?2004h'
echo "fake claude ready"
while IFS= read -r line; do
  : > "$saved"
  printf '%s\n' "$line" >> "$log.input"
  echo "got: $line"
  # Like Claude Code's /exit: the program ends, and its pane is left behind.
  typed=$(printf '%s' "$line" | tr -d '\033')
  typed=${typed#'[200~'}
  typed=${typed%'[201~'}
  [ "$typed" = /exit ] && echo "fake claude exited" && exit 0
done

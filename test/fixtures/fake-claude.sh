#!/bin/sh
# Stands in for `claude` in the tests: records its arguments and working folder, then records
# every line typed into it until it is killed. It turns on bracketed paste like Claude Code.
log="$KF_TEST_LOG/$$"
pwd > "$log.cwd"
for arg in "$@"; do printf '%s\0' "$arg"; done > "$log.args"
printf '\033[?2004h'
echo "fake claude ready"
while IFS= read -r line; do
  printf '%s\n' "$line" >> "$log.input"
  echo "got: $line"
done

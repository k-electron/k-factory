#!/bin/sh
# Prints each failed browser test's error context, the page as a screen reader reads it when the
# test failed, into the CI job's log, one group per test (issue 536): the run's artifacts can't
# be read from the build box, and a failure seen only in WebKit is otherwise blind.
#   scripts/print-failures.sh [test-results]
set -eu
results=${1:-test-results}
[ -d "$results" ] || exit 0
find "$results" -name error-context.md | sort | while read -r context; do
  echo "::group::$(basename "$(dirname "$context")")"
  cat "$context"
  echo "::endgroup::"
done

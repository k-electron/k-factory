#!/bin/sh
# CI's `check` job only (ticket 608): names each job of this run that GitHub cancelled before
# any runner took it. A hosted macOS job can wait in GitHub's queue and be dropped with no step
# run, which turns a run red whose code passed; this says so in the run, as an error line on the
# job. It decides nothing: `check`'s own verdict still fails such a run. Needs `gh` and
# GH_TOKEN with the right to read the run's jobs.
set -u

jobs="repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/attempts/$GITHUB_RUN_ATTEMPT/jobs?per_page=100"
if ! names=$(gh api "$jobs" --jq '.jobs[] | select(.conclusion == "cancelled" and ((.runner_name // "") == "")) | .name'); then
  echo "ci-no-runner: couldn't read this run's jobs"
  exit 0
fi
printf '%s\n' "$names" | while IFS= read -r name; do
  [ -n "$name" ] || continue
  echo "::error title=$name got no runner::GitHub cancelled $name before any runner took it: GitHub's queue, not the change (ticket 608). Re-run it once."
done
exit 0

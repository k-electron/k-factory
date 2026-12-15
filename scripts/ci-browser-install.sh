#!/bin/sh
# CI's e2e and iphone jobs only (ticket 602): installs Playwright's browsers and their system
# libraries in two tries, each cut at a time limit. An install takes about 30 s; a slow Ubuntu
# mirror once took a shard past its 15 minutes, so it was cancelled before any test ran and read
# as a failed test run. A try that runs past its limit or fails is tried once more, which may
# reach another of the runner's mirrors; two that fail say plainly it was the download.
#
#   scripts/ci-browser-install.sh <seconds per try> <install command…>
set -u

limit=$1
shift
for try in 1 2; do
  timeout "$limit" "$@"
  status=$?
  [ "$status" -eq 0 ] && exit 0
  if [ "$status" -eq 124 ]; then
    echo "ci-browser-install: try $try ran past $limit s"
  else
    echo "ci-browser-install: try $try failed with exit $status"
  fi
done
echo "::error::The browsers and their libraries didn't install in two tries of $limit s. This is the runner's download (ticket 602), not a test: re-run the job."
exit 1

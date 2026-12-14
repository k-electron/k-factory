#!/bin/sh
# CI's e2e job only (ticket 489): sets aside every apt source on the runner but Ubuntu's own
# archive, before Playwright's `--with-deps` refreshes apt for the browsers' libraries, which all
# come from Ubuntu's archive. A third-party source the runner image ships (Microsoft's, Docker's)
# that is down or unsigned then can't fail the shard. The runner is thrown away after the job.
#
#   sudo scripts/ci-apt-sources.sh [sources folder] [folder to set them aside in]
set -eu

lists=${1:-/etc/apt/sources.list.d}
aside=${2:-/var/tmp/apt-sources-set-aside}
mkdir -p "$aside"
for source in "$lists"/*; do
  [ -f "$source" ] || continue
  # Ubuntu's archive: archive., security., ports. or a mirror's ….archive.ubuntu.com/ubuntu, or
  # a mirror list, which is how GitHub's runner image names Ubuntu's mirrors
  # (mirror+file:/etc/apt/apt-mirrors.txt); a third-party source names its own host.
  if grep -Eq '://([a-z0-9-]+\.)*(archive|security|ports)\.ubuntu\.com/|mirror\+file:' "$source"; then
    continue
  fi
  mv "$source" "$aside/"
  echo "ci-apt-sources: set aside $(basename "$source")"
done

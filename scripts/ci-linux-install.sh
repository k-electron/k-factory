#!/bin/sh
# The Linux install on a GitHub runner (ticket 811): install, update and uninstall, run as
# docs/setup.md gives them for Linux, through systemd's user manager (ADR 0067). CI's
# `linux-install` job turns on lingering for the runner's own user first, as setup.md asks the
# Owner to, and runs this once tmux is in.
#
# Stand-ins: a local bare repo for GitHub's k-electron/k-factory, cloned where setup.md clones
# it; test/fixtures/host/claude for Claude Code; and test/fixtures/host/tailscale for Tailscale,
# since a runner can't join the tailnet. `gh` is the runner's own, signed in with the job's
# token. It uses the Installed instance's folders, port and tmux socket, so it is never run
# where k-factory is installed.
set -eu

[ -n "${CI:-}" ] || { echo "ci-linux-install: installs k-factory for this user; CI only" >&2; exit 2; }

here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
export GIT_AUTHOR_NAME=ci GIT_AUTHOR_EMAIL=ci@example.com
export GIT_COMMITTER_NAME=ci GIT_COMMITTER_EMAIL=ci@example.com
unset K_FACTORY_INSTANCE
root="$HOME/.local/share/k-factory"
app="$root/app"
units="$HOME/.config/systemd/user"
origin="$work/origin.git"
seed="$work/seed"
export KF_TAILSCALE_STATE="$work/tailscale.json"

say() { printf '\n== %s\n' "$*"; }
check() {
  what=$1
  shift
  if "$@"; then echo "ok: $what"; else echo "::error title=Linux install::$what"; exit 1; fi
}
answers() {
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:7780/api/state)" = 403 ]
}
# Polls `$@` once a second for up to $1 seconds.
within() {
  seconds=$1
  shift
  waited=0
  until "$@"; do
    [ "$waited" -ge "$seconds" ] && return 1
    sleep 1
    waited=$((waited + 1))
  done
}
active() { systemctl --user is-active --quiet "$1"; }
main_pid() { systemctl --user show -p MainPID --value k-factory.service; }
# Runs `$@` into $work/<name>.log and shows it; its own exit status is the step's.
logged() {
  name=$1
  shift
  status=0
  "$@" >"$work/$name.log" 2>&1 || status=$?
  cat "$work/$name.log"
  return "$status"
}
stop() {
  status=$?
  if [ "$status" -ne 0 ]; then
    for log in "$HOME/.local/state/k-factory/server.log" "$HOME/.local/state/k-factory/update.log"; do
      [ -f "$log" ] && { echo "--- $log"; tail -n 80 "$log"; }
    done
    systemctl --user status k-factory.service --no-pager 2>/dev/null | tail -n 20 || true
  fi
  if [ -x "$app/scripts/k-factory" ]; then
    "$app/scripts/k-factory" uninstall --purge >/dev/null 2>&1 || true
  fi
  tmux -L k-factory kill-server 2>/dev/null || true
  rm -rf "$work" "$root" "$HOME/kf-linux-project"
}
trap stop EXIT

say "systemd's user manager, with lingering on"
uid=$(id -u)
export XDG_RUNTIME_DIR="/run/user/$uid"
export DBUS_SESSION_BUS_ADDRESS="unix:path=$XDG_RUNTIME_DIR/bus"
check "the user manager answers" within 30 systemctl --user show-environment

say "stand-ins for Claude Code and Tailscale, on PATH"
mkdir -p "$work/bin"
# Through a script, not a link: the stand-in finds its Node beside itself, in the clone.
printf '#!/bin/sh\nexec "%s/test/fixtures/host/claude" "$@"\n' "$app" >"$work/bin/claude"
cp "$here/test/fixtures/host/tailscale" "$work/bin/tailscale"
chmod +x "$work/bin/claude" "$work/bin/tailscale"
export PATH="$work/bin:$PATH"
check "gh is signed in" gh auth status

say "a stand-in for GitHub: this change as main of a local repo"
git init -q --bare -b main "$origin"
mkdir "$seed"
git -C "$here" archive HEAD | tar -xf - -C "$seed"
git -C "$seed" init -q -b main
git -C "$seed" add -A
git -C "$seed" commit -q -m "the change under test"
git -C "$seed" push -q "$origin" main

say "setup.md, Install on Linux, step 4: clone and install"
mkdir -p "$root"
git clone -q "$origin" "$app"
cd "$app"
check "the dry run finished" logged dry-run scripts/k-factory install --dry-run
check "the dry run wrote no unit" test ! -e "$units/k-factory.service"
check "the dry run published nothing" test ! -e "$KF_TAILSCALE_STATE"
check "install finished" logged install scripts/k-factory install
for unit in k-factory.service k-factory-update.service k-factory-update.timer; do
  check "install wrote $unit" test -f "$units/$unit"
done
check "the server's unit is running" active k-factory.service
check "the hourly update's timer is running" active k-factory-update.timer
check "the server answers on 127.0.0.1:7780, refusing a request with no login" answers
check "status ran" logged status scripts/k-factory status
check "status says the server is loaded and answering" \
  grep -q "^server   loaded, answering" "$work/status.log"
check "status says the hourly update is loaded" grep -q "^update   checks main every" "$work/status.log"
check "status says k-factory is published on 8443" \
  grep -q "^tailnet  https://host.example.ts.net:8443/" "$work/status.log"
check "status says the Preview is published on 10000" \
  grep -q "^preview  https://host.example.ts.net:10000/" "$work/status.log"

say "a Session, which outlives the server"
project="$HOME/kf-linux-project"
git init -q -b main "$project"
echo "A project" >"$project/README.md"
git -C "$project" add -A
git -C "$project" commit -q -m "first"
api() {
  curl -sf -X "$1" -H "Tailscale-User-Login: owner@example.com" \
    -H "Origin: http://127.0.0.1:7780" -H "Content-Type: application/json" \
    ${3:+--data "$3"} "http://127.0.0.1:7780$2"
}
json() { python3 -c "import json, sys; d = json.load(sys.stdin); print($1)"; }
workspace=$(api POST /api/workspaces "{\"folder\":\"$project\"}" | json "d['id']")
idea=$(api POST "/api/workspaces/$workspace/ideas" '{"title":"Check the Linux install"}' | json "d['id']")
stage=$(api GET /api/state | json "d['stages'][0]['id']")
session=$(api POST "/api/ideas/$idea/moves" "{\"to\":\"$stage\"}" | json "d['sessionId']")
check "a Session opened" test -n "$session"
has_session() { tmux -L k-factory has-session -t "=kf-$session" 2>/dev/null; }
check "its tmux session is running" within 30 has_session

say "the server crashes: systemd starts it again, and the Session keeps running"
before=$(main_pid)
check "systemd knows the server's process" test "${before:-0}" != 0
kill -9 "$before"
moved_on() { pid=$(main_pid); [ -n "$pid" ] && [ "$pid" != 0 ] && [ "$pid" != "$before" ]; }
check "systemd started the server again" within 30 moved_on
check "the server answers again" within 60 answers
check "the Session kept running" has_session

say "a new main: update moves to it and starts the server again"
echo "A change after install." >>"$seed/CONTRIBUTING.md"
git -C "$seed" commit -q -am "a change after install"
git -C "$seed" push -q "$origin" main
newest=$(git -C "$seed" rev-parse HEAD)
before=$(main_pid)
check "update finished" logged update scripts/k-factory update
check "update says it updated" grep -q " updated " "$work/update.log"
check "the clone is on the new main" test "$(git rev-parse HEAD)" = "$newest"
check "the server was started again" moved_on
check "the server answers after the update" within 60 answers
running_commit() { api GET /api/version | json "d['running']['commit']"; }
check "the server runs the new commit" test "$(running_commit)" = "$(git rev-parse --short=7 HEAD)"
check "the Session kept running through the update" has_session
check "the second update finished" logged update-again scripts/k-factory update
check "a second update finds nothing new" grep -q " up to date at " "$work/update-again.log"

say "setup.md, Afterwards: remove"
check "uninstall finished" logged uninstall scripts/k-factory uninstall --purge
for unit in k-factory.service k-factory-update.service k-factory-update.timer; do
  check "uninstall removed $unit" test ! -e "$units/$unit"
done
no_units() {
  systemctl --user list-unit-files >"$work/unit-files" && ! grep -q k-factory "$work/unit-files"
}
check "systemd lists no k-factory unit" no_units
check "the server stopped" sh -c '! curl -s -o /dev/null http://127.0.0.1:7780/api/state'
check "nothing is published" sh -c "test \"\$(tailscale serve status --json)\" = '{}'"
check "the Sessions ended" sh -c '! tmux -L k-factory ls 2>/dev/null'
check "the data is gone" test ! -e "$root/data"
check "the logs are gone" test ! -e "$HOME/.local/state/k-factory"
echo "ok: the Linux install, update and uninstall ran as docs/setup.md gives them"

#!/bin/sh
# The Host on a macOS runner (ticket 389): docs/setup.md's steps from a clean Mac, then an
# update to a newer commit, an update to one that migrates its data and then never answers
# (it must go back with the code and the data, ADR 0052), and `uninstall --purge`, checking
# that nothing of k-factory's is left. CI's `host` job runs it (.github/workflows/ci.yml).
#
# Stand-ins: a local bare repo for GitHub's k-electron/k-factory (so updates can be pushed to
# it), and test/fixtures/host/ for Tailscale and Claude Code. The real gh runs, signed in by
# GH_TOKEN. It changes the runner's own LaunchAgents, Application Support and Logs, so it is
# never run on a Mac anyone uses.
set -eu

[ "$(uname -s)" = Darwin ] || { echo "ci-macos-host: runs on macOS only" >&2; exit 2; }
[ -n "${CI:-}" ] || { echo "ci-macos-host: changes this Mac's LaunchAgents; CI only" >&2; exit 2; }

here=$(cd "$(dirname "$0")/.." && pwd)
export PATH="$here/test/fixtures/host:$PATH"
work=$(mktemp -d)
export K_FACTORY_CI_SERVE_STATE="$work/serve.json"
export GIT_AUTHOR_NAME=ci GIT_AUTHOR_EMAIL=ci@example.com
export GIT_COMMITTER_NAME=ci GIT_COMMITTER_EMAIL=ci@example.com
unset K_FACTORY_INSTANCE

support="$HOME/Library/Application Support/k-factory"
app="$support/app"
data="$support/data"
logs="$HOME/Library/Logs/k-factory"
agents="$HOME/Library/LaunchAgents"
domain="gui/$(id -u)"
origin="$work/origin.git"
seed="$work/seed"

say() { printf '\n== %s\n' "$*"; }
check() {
  what=$1
  shift
  if "$@"; then echo "ok: $what"; else echo "::error title=macOS Host::$what"; exit 1; fi
}
answers() {
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:7780/api/state)" = 403 ]
}
loaded() { launchctl print "$domain/$1" >/dev/null 2>&1; }
schema() { sqlite3 "$data/k-factory.db" "PRAGMA user_version"; }
# What k-factory could leave behind, to compare before and after.
footprint() {
  for dir in "$agents" "$HOME/Library/Application Support" "$HOME/Library/Logs"; do
    ls -A "$dir" 2>/dev/null | sed "s|^|$dir/|"
  done
  launchctl list | awk '{ print $3 }' | grep -i k-factory || true
  tmux -L k-factory ls 2>/dev/null || true
  ps -Ao command | grep -F "$support" | grep -v grep || true
}
dump() {
  for log in "$logs/server.log" "$logs/update.log"; do
    [ -f "$log" ] && { echo "--- $log"; tail -n 80 "$log"; }
  done
  return 0
}
trap 'status=$?; [ "$status" -eq 0 ] || dump; rm -rf "$work"' EXIT

footprint >"$work/before"

say "a stand-in for GitHub: this change as main of a local repo"
git init -q --bare -b main "$origin"
mkdir "$seed"
git -C "$here" archive HEAD | tar -xf - -C "$seed"
git -C "$seed" init -q -b main
git -C "$seed" add -A
git -C "$seed" commit -q -m "the change under test"
git -C "$seed" push -q "$origin" main

say "docs/setup.md, step 3: clone and install"
mkdir -p "$support"
git clone -q "$origin" "$app"
cd "$app"
scripts/k-factory install --dry-run
check "the dry run loads no LaunchAgent" test ! -e "$agents/com.k-factory.server.plist"
check "the dry run publishes nothing" test ! -s "$K_FACTORY_CI_SERVE_STATE"
scripts/k-factory install
check "the server answers on 127.0.0.1:7780, refusing a request with no login" answers
check "the server's LaunchAgent is loaded" loaded com.k-factory.server
check "the update's LaunchAgent is loaded" loaded com.k-factory.update
check "it is published on HTTPS port 8443, to the server" \
  grep -q '"host.example.ts.net:8443":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:7780"}}}' \
  "$K_FACTORY_CI_SERVE_STATE"
check "its Preview is published on HTTPS port 10000, to its own listener (ticket 654)" \
  grep -q '"host.example.ts.net:10000":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:7781"}}}' \
  "$K_FACTORY_CI_SERVE_STATE"
scripts/k-factory status
before=$(schema)
check "the database has a schema" test "$before" -gt 0

say "ticket 527: k-factory's own repo as a Workspace, developed from a Session"
# A fresh clone, added as a Workspace; its Session's stand-in Claude Code runs the steps
# CONTRIBUTING.md gives, as its Bash tool would: bootstrap, the checks, then a worktree and a push.
# The checks are `pnpm check` and one end-to-end spec in the browser the toolchain installed:
# the whole browser suite fails 7 tests on a macOS runner yet (ticket 623).
# through the pre-push hook's local slot. The Host must come through it untouched.
project="$HOME/k-factory-dev"
git clone -q "$origin" "$project"
footprint >"$work/ws-before"
server_pid() { launchctl print "$domain/com.k-factory.server" | awk '$1 == "pid" { print $3 }'; }
host_pid=$(server_pid)
check "the Host's server has a process" test -n "$host_pid"
# The Session runs in the Idea's own worktree (ticket 655), so its second worktree takes the
# packages and browsers from there, wherever that is.
cat >"$work/in-session.sh" <<SCRIPT
env >"$work/ws-env"
here=\$(pwd)
echo "\$here" >"$work/ws-pwd"
{
  scripts/bootstrap.sh --no-osv-scanner &&
    . scripts/env.sh &&
    pnpm install --frozen-lockfile &&
    PLAYWRIGHT_BROWSERS_PATH=.runtime/ms-playwright pnpm exec playwright install chromium &&
    git config core.hooksPath .githooks &&
    pnpm check &&
    pnpm test:e2e e2e/first-slice.spec.ts --project=phone &&
    git worktree add -q -b workspace-check "$project-wt" &&
    cd "$project-wt" &&
    ln -s "\$here/node_modules" node_modules &&
    ln -s "\$here/.runtime" .runtime &&
    echo "Checked from a Workspace on the Host." >>CONTRIBUTING.md &&
    git -c user.name=ci -c user.email=ci@example.com commit -q -am "a docs change" &&
    git push -u origin workspace-check
} >"$work/ws.log" 2>&1
echo \$? >"$work/ws-status"
SCRIPT
api() {
  curl -sf -X "$1" -H "Tailscale-User-Login: owner@example.com" \
    -H "Origin: http://127.0.0.1:7780" -H "Content-Type: application/json" \
    ${3:+--data "$3"} "http://127.0.0.1:7780$2"
}
# Reads one value out of the JSON on stdin: `json "d['id']"`.
json() { python3 -c "import json, sys; d = json.load(sys.stdin); print($1)"; }
workspace=$(api POST /api/workspaces "{\"folder\":\"$project\"}" | json "d['id']")
idea=$(api POST "/api/workspaces/$workspace/ideas" '{"title":"Check k-factory"}' | json "d['id']")
stage=$(api GET /api/state | json "d['stages'][0]['id']")
session=$(api POST "/api/ideas/$idea/moves" "{\"to\":\"$stage\"}" | json "d['sessionId']")
check "a Session opened in the Workspace" test -n "$session"
pane() { tmux -L k-factory capture-pane -p -J -t "=kf-$session:"; }
# The Stage's Prompt is typed unsent into the input once Claude Code is ready; a message would
# go in after it, on the same line. So wait for it, clear it as the Owner would, then ask.
typed=$(api GET /api/state | json "d['stages'][0]['prompt'].split()[0]")
prompt_typed() { pane | grep -qF -- "$typed"; }
waited=0
until prompt_typed || [ "$waited" -ge 60 ]; do
  sleep 1
  waited=$((waited + 1))
done
check "the Stage's Prompt was typed into the Session" prompt_typed
tmux -L k-factory send-keys -t "=kf-$session:" C-u
api POST "/api/sessions/$session/messages" "{\"text\":\"/bash sh $work/in-session.sh\"}"
# The script's first line notes its environment: within two minutes, or it never started.
waited=0
until [ -f "$work/ws-env" ] || [ "$waited" -ge 120 ]; do
  sleep 5
  waited=$((waited + 5))
done
if [ ! -f "$work/ws-env" ]; then
  pane
  check "the Session ran the command it was sent" false
fi
waited=0
until [ -f "$work/ws-status" ] || [ "$waited" -ge 5400 ]; do
  sleep 30
  waited=$((waited + 30))
done
if [ "$(cat "$work/ws-status" 2>/dev/null)" != 0 ]; then
  tail -n 150 "$work/ws.log" 2>/dev/null
  pane | tail -n 40
  check "bootstrap, the checks, a worktree and a push ran from the Session" false
fi
echo "ok: bootstrap, the checks, a worktree and a push ran from the Session"
check "the Session ran in the Idea's own worktree" \
  grep -q "^$project/.claude/worktrees/idea-" "$work/ws-pwd"
check "the Session's commands saw no K_FACTORY_ setting and no TMUX" \
  sh -c '! grep -Eq "^(K_FACTORY_|TMUX=|TMUX_PANE=)" "$1"' sh "$work/ws-env"
check "the push ran the pre-push hook's check" grep -q "Tests picked by the blast radius" "$work/ws.log"
check "the push reached the Workspace's remote" git -C "$origin" rev-parse -q --verify workspace-check
check "the Host's server ran throughout, never restarted" \
  test "$(server_pid)" = "$host_pid"
check "the server answers after the Workspace's checks" answers
api DELETE "/api/sessions/$session" >/dev/null
api DELETE "/api/workspaces/$workspace" >/dev/null
git -C "$origin" branch -q -D workspace-check
rm -rf "$project" "$project-wt"
# What the project's own tools left under the user's folders (a test runner's cache, say) is the
# project's, not k-factory's: left out of the final comparison.
footprint >"$work/ws-after"
sort "$work/ws-before" >"$work/ws-before.sorted"
sort "$work/ws-after" | comm -13 "$work/ws-before.sorted" - >"$work/ws-own"

say "an update to a newer main"
git -C "$seed" commit -q --allow-empty -m "a newer main"
git -C "$seed" push -q "$origin" main
newer=$(git -C "$seed" rev-parse HEAD)
scripts/k-factory update
check "the checkout moved to the newer main" test "$(git rev-parse HEAD)" = "$newer"
check "the server answers after the update" answers

say "an update to a main that migrates its data and then never answers"
printf 'import "../../test/fixtures/host/forced-failure.ts";\n' >"$work/main.ts"
cat "$seed/src/server/main.ts" >>"$work/main.ts"
cp "$work/main.ts" "$seed/src/server/main.ts"
git -C "$seed" commit -q -am "a main that migrates and doesn't answer"
git -C "$seed" push -q "$origin" main
if scripts/k-factory update >"$work/update.out" 2>&1; then
  cat "$work/update.out"
  check "the update reports a failure" false
fi
cat "$work/update.out"
check "it says it went back with the data" \
  grep -q "so it went back to ${newer%"${newer#???????}"} and put back its data" "$work/update.out"
check "the code went back" test "$(git rev-parse HEAD)" = "$newer"
check "the data went back to schema $before" test "$(schema)" = "$before"
check "what the new version wrote is kept as a failed- copy" \
  sh -c 'ls "$1/backups" | grep -q "^failed-"' sh "$data"
check "the server answers on the old version" answers

say "docs/setup.md, Remove: uninstall --purge, then delete the folder"
scripts/k-factory uninstall --purge | tee "$work/uninstall.out"
check "it names the folder setup made as what's left to delete" \
  grep -qF "rm -rf \"$support\"" "$work/uninstall.out"
cd "$HOME"
rm -rf "$support"
check "no LaunchAgent is loaded" sh -c '! launchctl print "$1/com.k-factory.server" >/dev/null 2>&1 && ! launchctl print "$1/com.k-factory.update" >/dev/null 2>&1' sh "$domain"
check "nothing listens on 7780" sh -c '! lsof -nP -iTCP:7780 -sTCP:LISTEN >/dev/null'
check "nothing listens on 7781" sh -c '! lsof -nP -iTCP:7781 -sTCP:LISTEN >/dev/null'
check "k-factory's tmux server is gone" sh -c '! tmux -L k-factory ls >/dev/null 2>&1'
check "nothing is published" sh -c '! grep -q Web "$1"' sh "$K_FACTORY_CI_SERVE_STATE"
footprint | grep -vxF -f "$work/ws-own" >"$work/after" || true
if ! diff -u "$work/before" "$work/after"; then
  check "nothing of k-factory's is left (LaunchAgents, Application Support, Logs, processes)" false
fi
echo "ok: nothing of k-factory's is left (LaunchAgents, Application Support, Logs, processes)"

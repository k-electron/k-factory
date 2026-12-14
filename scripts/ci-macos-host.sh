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
scripts/k-factory status
before=$(schema)
check "the database has a schema" test "$before" -gt 0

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

say "the roadmap dashboard (ticket 578): pnpm roadmap install, from this checkout"
(. scripts/env.sh && pnpm -s roadmap install)
dash_answers() {
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:7785/)" = 200 ]
}
tries=0
until dash_answers || [ $tries -ge 30 ]; do sleep 1; tries=$((tries + 1)); done
check "the dashboard's refresh LaunchAgent is loaded" loaded com.k-factory.roadmap-refresh
check "the dashboard's page LaunchAgent is loaded" loaded com.k-factory.roadmap-serve
check "the dashboard answers on 127.0.0.1:7785" dash_answers
check "the dashboard is published on HTTPS port 8444, to its page" \
  grep -qF '"host.example.ts.net:8444":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:7785"}}}' "$K_FACTORY_CI_SERVE_STATE"
check "the hooks are in Claude Code's settings" \
  grep -qF "scripts/roadmap/cli.ts' hook" "$HOME/.claude/settings.json"

say "docs/setup.md, Remove: uninstall --purge, then delete the folder"
scripts/k-factory uninstall --purge | tee "$work/uninstall.out"
check "it names the folder setup made as what's left to delete" \
  grep -qF "rm -rf \"$support\"" "$work/uninstall.out"
cd "$HOME"
rm -rf "$support"
check "no LaunchAgent is loaded" sh -c '! launchctl print "$1/com.k-factory.server" >/dev/null 2>&1 && ! launchctl print "$1/com.k-factory.update" >/dev/null 2>&1' sh "$domain"
check "nothing listens on 7780" sh -c '! lsof -nP -iTCP:7780 -sTCP:LISTEN >/dev/null'
check "k-factory's tmux server is gone" sh -c '! tmux -L k-factory ls >/dev/null 2>&1'
check "nothing is published" sh -c '! grep -q Web "$1"' sh "$K_FACTORY_CI_SERVE_STATE"
check "nothing listens on 7785" sh -c '! lsof -nP -iTCP:7785 -sTCP:LISTEN >/dev/null'
check "the dashboard's hooks are gone" \
  sh -c '! grep -qF "scripts/roadmap/cli.ts" "$1/.claude/settings.json" 2>/dev/null' sh "$HOME"
footprint >"$work/after"
if ! diff -u "$work/before" "$work/after"; then
  check "nothing of k-factory's is left (LaunchAgents, Application Support, Logs, processes)" false
fi
echo "ok: nothing of k-factory's is left (LaunchAgents, Application Support, Logs, processes)"

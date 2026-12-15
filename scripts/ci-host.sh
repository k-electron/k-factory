#!/bin/sh
# The Host on a Linux runner (tickets 527 and 676): k-factory's server, started from this
# checkout as the Installed instance, with k-factory's own repo as a Workspace developed from a
# Session. CI's `host` job runs it (.github/workflows/ci.yml) once the checkout's packages and
# the browsers' system libraries are in. Install, update, rollback and uninstall go through
# launchd on the Owner's Mac, which no GitHub runner has: `scripts/k-factory status` checks them
# there (docs/setup.md).
#
# Stand-ins: a local bare repo for GitHub's k-electron/k-factory (so the Workspace can push to
# it), and test/fixtures/host/claude for Claude Code. It uses the Installed instance's port and
# tmux socket, so it is never run where k-factory is installed.
set -eu

[ -n "${CI:-}" ] || { echo "ci-host: uses the Installed instance's port and tmux socket; CI only" >&2; exit 2; }

here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
export GIT_AUTHOR_NAME=ci GIT_AUTHOR_EMAIL=ci@example.com
export GIT_COMMITTER_NAME=ci GIT_COMMITTER_EMAIL=ci@example.com
unset K_FACTORY_INSTANCE
origin="$work/origin.git"
seed="$work/seed"
server=

say() { printf '\n== %s\n' "$*"; }
check() {
  what=$1
  shift
  if "$@"; then echo "ok: $what"; else echo "::error title=Host::$what"; exit 1; fi
}
answers() {
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:7780/api/state)" = 403 ]
}
running() { kill -0 "$server" 2>/dev/null; }
stop() {
  status=$?
  if [ "$status" -ne 0 ] && [ -f "$work/server.log" ]; then
    echo "--- server.log"
    tail -n 80 "$work/server.log"
  fi
  [ -n "$server" ] && kill "$server" 2>/dev/null
  tmux -L k-factory kill-server 2>/dev/null || true
  rm -rf "$work"
}
trap stop EXIT

say "a stand-in for GitHub: this change as main of a local repo"
git init -q --bare -b main "$origin"
mkdir "$seed"
git -C "$here" archive HEAD | tar -xf - -C "$seed"
git -C "$seed" init -q -b main
git -C "$seed" add -A
git -C "$seed" commit -q -m "the change under test"
git -C "$seed" push -q "$origin" main

say "the Host's server, from this checkout, built"
cd "$here"
"$here/.runtime/bin/pnpm" build
K_FACTORY_INSTANCE=installed K_FACTORY_DATA_DIR="$work/data" \
  K_FACTORY_ALLOWED_LOGIN=owner@example.com K_FACTORY_CLAUDE="$here/test/fixtures/host/claude" \
  KF_TEST_LOG="$work/claude-log" \
  "$here/.runtime/bin/node" src/server/main.ts >"$work/server.log" 2>&1 &
server=$!
waited=0
until answers || [ "$waited" -ge 60 ]; do
  sleep 1
  waited=$((waited + 1))
done
check "the server answers on 127.0.0.1:7780, refusing a request with no login" answers

say "ticket 527: k-factory's own repo as a Workspace, developed from a Session"
# A fresh clone, added as a Workspace; its Session's stand-in Claude Code runs the steps
# CONTRIBUTING.md gives, as its Bash tool would: bootstrap, the checks, then a worktree and a push
# through the pre-push hook's local slot. The checks are `pnpm check` and one end-to-end spec in
# the browser the toolchain installed. The Host must come through it untouched.
project="$HOME/k-factory-dev"
git clone -q "$origin" "$project"
check "the Host's server has a process" running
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
# The Stage's Prompt is typed unsent into the input once Claude Code is ready, and a message
# sent from Compose would go in under it (ticket 668). So wait for it, then clear it and type the
# command in its place, as the Owner would in the Terminal view.
typed=$(api GET /api/state | json "d['stages'][0]['prompt'].split()[0]")
prompt_typed() { pane | grep -qF -- "$typed"; }
waited=0
until prompt_typed || [ "$waited" -ge 60 ]; do
  sleep 1
  waited=$((waited + 1))
done
check "the Stage's Prompt was typed into the Session" prompt_typed
tmux -L k-factory send-keys -t "=kf-$session:" C-u
tmux -L k-factory send-keys -t "=kf-$session:" -l "/bash sh $work/in-session.sh"
tmux -L k-factory send-keys -t "=kf-$session:" Enter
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
until [ -f "$work/ws-status" ] || [ "$waited" -ge 2700 ]; do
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
check "the Host's server ran throughout" running
check "the server answers after the Workspace's checks" answers
api DELETE "/api/sessions/$session" >/dev/null
api DELETE "/api/workspaces/$workspace" >/dev/null
rm -rf "$project" "$project-wt"

# Contributing

## Toolchain

The checkout carries its own Node and pnpm (PRINCIPLES.md 10):

```sh
scripts/bootstrap.sh     # once, and after .node-version, packageManager or
                         # scripts/osv-scanner.sha256 change (also fetches OSV-Scanner)
. scripts/env.sh         # in each shell: puts .runtime/bin first on PATH
pnpm install
pnpm test:e2e:install    # once: Playwright's Chromium, and WebKit for the
                         # iPhone project, into .runtime/
git config core.hooksPath .githooks   # runs pnpm check:changed before each push
```

Host dependencies for development: tmux and git.

### From a Workspace on the Host

k-factory's own repo can be a Workspace on the installed Host, and its Sessions develop it
(ticket 527, grill `docs/grills/2026-12-15-session-env.md`). Clone it into a folder of its own,
not the Host's checkout under `~/Library/Application Support/k-factory`, add that folder as a
Workspace, and the steps above run from a Session as from a terminal, one worktree per branch.
What Claude runs there gets nothing of the Host's own: the launcher drops every `K_FACTORY_*`
setting, so `pnpm dev` and `pnpm start` take the Dev instance (port 7790, `./.data`, the
`k-factory-dev` socket) and the tests their own ports, folders and `kf-test-*` sockets; and a
`SessionStart` hook unsets `TMUX` and `TMUX_PANE` in `CLAUDE_ENV_FILE`, so a bare `tmux` can't
reach the Host's socket, and leaves every folder of the Host's checkout off the PATH, so a
command finds the Owner's Node and pnpm, not the Host's `.runtime/bin` (ticket 618). Two checkouts running `pnpm dev` at once still share port 7790: give
one its own with `K_FACTORY_PORT` and `K_FACTORY_TMUX_SOCKET`.

## Everyday commands

- `pnpm dev`: the Dev instance (server on 7790 in watch mode, plus Vite). Vite sends the
  login header that `tailscale serve` would; set `K_FACTORY_ALLOWED_LOGIN` to change it.
- `pnpm check`: lint, typecheck, unit and server tests.
- `pnpm check:changed [--head <commit>]`: the pre-push check, which every push runs for each
  pushed commit (HEAD by default). It runs the blast-radius plan of what the commit changes since
  its merge base with `origin/main`: lint always, typecheck with any code, the unit tests the
  change can affect, and only the browser specs it touched; every browser spec runs on GitHub.
  It prints what it picked and why. A docs-only push runs lint alone, a push of one spec that
  spec; a change to config, `scripts/` or test infrastructure runs lint, typecheck and every unit
  test. Fetch `origin` first: a stale `origin/main` only widens the change. Runs take one of
  `KF_LOCAL_SLOTS` (2 by default) local slots, so parallel checkouts take turns for the CPU; a
  run that waits says so.
- `pnpm check:all`: `pnpm check`, then the browser tests. On the pull request GitHub CI runs
  the browser tests the change can affect (ticket 311), and on `main` every one.
- `pnpm test:e2e`: builds, then drives the UI with Playwright on a Pixel 7 and on desktop in
  Chromium, and runs every phone spec and Storyboard walk (ADR 0048) in WebKit on an iPhone 14
  too (ticket 391). Needs `pnpm test:e2e:install` once; without WebKit it says so and runs in
  Chromium only, and GitHub's run runs WebKit. One project alone: `pnpm test:e2e
  --project=iphone [<spec>]` (or `phone`, `desktop`). Linux needs WebKit's system libraries
  too: `pnpm test:e2e:install --with-deps`, which asks for `sudo`. On GitHub a failed browser
  test's error context, the page as a screen reader reads it at the failure, is printed into
  its job's log by `scripts/print-failures.sh`, a group per test (issue 536).
- `pnpm ci:local`: by hand, everything the CI and OSV-Scanner workflows run: the lockfile
  check, lint, typecheck, the unit tests, the browser tests and OSV-Scanner over
  `pnpm-lock.yaml` (an accepted finding goes in `osv-scanner.toml`). It fails when any step
  fails.
  `pnpm ci:local --comment <PR>` also posts the commit, each step's result and time, and the
  test counts on that PR; it refuses from a working tree with changes or from a commit that
  isn't the PR's head. It is not the merge gate; GitHub CI is (ADR 0051). OSV-Scanner is the
  binary `scripts/bootstrap.sh` fetched into `.runtime/`, checked against its pinned SHA-256
  before every scan. CI's jobs bootstrap with `--no-osv-scanner`: none of them runs the scanner
  (the OSV-Scanner workflow scans with Google's action), so a refused download can't fail them.
  The Host's install and updates bootstrap the same way: nothing on the Host runs it.
- `pnpm pr:gate <PR>`: waits for the pull request's CI and OSV-Scanner runs on its head commit
  (every 30 s, 30 minutes at most), prints each verdict with its link, and exits 0 only when
  both passed on the commit that is still the PR's head. It starts nothing and posts nothing.
  Needs `gh`, signed in. Its exit codes:
  - 0: both workflows passed on the PR's head commit.
  - 1: a run did not succeed (its conclusion is named: failure, cancelled, timed_out…), or the
    PR moved on to another commit while the gate waited; run it again for the new head.
  - 2: a workflow had no run from the pull request on the head commit 2 minutes in (it is
    named; a push starts one), or the runs were still going after 30 minutes.
  - 3: `gh` couldn't ask GitHub: it isn't installed, isn't signed in, can't reach GitHub, or
    GitHub answered with an error.
  - 4: a bad argument (not a pull request number), or no such pull request in this checkout's
    repository.
- `pnpm docs:screenshots`: makes the docs' screenshots in `docs/screenshots/` again from
  seeded placeholder data, on a phone, light and dark. Run it when a change alters a screen a
  picture shows (`pnpm test:e2e` fails on it with a diff image), and commit the new pictures
  with the change. A new picture is a line in `SCENES` in
  `e2e/docs-screenshots-phone.spec.ts`, shown by a page in
  README.md, `docs/guide/` or `docs/*.md` and under 200 KB, or `pnpm check` fails. The
  pictures are compared on Linux only.
- `pnpm format`: Biome, writing fixes.

## Tests

- `test/`: the server over HTTP and WebSocket, with real tmux on a throwaway socket and
  `test/fixtures/fake-claude.mjs` standing in for Claude Code. It logs each launch, and tests
  read that log (`test/fixtures/launch-log.ts`) while launches start, counting a launch by its
  `.args` file, so `.args` is written last, beside its place and renamed in: a launch appears
  whole. `test/fixtures/fake-gh.mjs` stands in for GitHub, keeping each project's repo in
  `.fake-github.json` in its folder. Tests read that file without the fake's lock, so every
  writer replaces it whole: written beside it, then renamed over it.
- The stand-in keeps to `src/server/claude-code.ts`, the one list of the Claude Code inputs
  k-factory relies on (ADR 0053): it turns away any other flag with Claude Code's own
  `error: unknown option` and fires only listed hook events, and `test/claude-code.test.ts`
  fails when a launch passes, or a default Stage prompt types, anything the list lacks. A new
  flag, setting, hook, variable or Stage skill goes on the list first, and a skill the agent
  docs come to name goes on `BUILD_SKILLS` (`test/claude-code.test.ts` fails until it does).
- `e2e/`: the browser, against the production build. Phone first. A phone spec runs in WebKit
  too, so it drives the page as both engines allow: a tap or a locator's own scroll, not
  Chrome's DevTools protocol or a mouse wheel. A test that can't run in WebKit passes
  `chromiumOnly(why)` from `e2e/engines.ts`; a failure that is the app's in WebKit is fixed, or
  gets its issue named in the why. Motion is measured in Chromium: in WebKit the long-frame and
  layout-shift checks read nothing. A spec that drags a chip
  lets go only once the chip in the air says what the drop does, and drops on a stop clear of
  the board's bottom fifth, where a held chip scrolls the board. A control's 44 px tap target
  is checked as `expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET)`, from
  `e2e/tap.ts`: to a hundredth of a pixel, since a box placed by a transform reads 43.99997 px
  on a phone's 2.625 pixel ratio from float rounding alone (ticket 612).
- A test that takes a Workspace's folder away renames it out of place rather than removing it:
  an Idea's GitHub work may still be running in the folder, and a remove can find a new entry
  mid-walk.
- Three docs checks run in `pnpm test`, so a slip fails `pnpm check` rather than waiting for a
  reviewer, and none touches the network:
  - `test/docs-links.test.ts`: every relative link, `#anchor` and image in README.md,
    `docs/guide/` and `docs/*.md` resolves to a tracked file and a heading GitHub would slug
    to it. External links aren't fetched.
  - `test/public-text.test.ts`: no tracked text file names a real email, `ts.net` host or
    `/Users/` or `/home/` account. Use the placeholders (`owner@example.com`,
    `<your-host>.<tailnet>.ts.net`, `/Users/owner`); a new one goes in the test's `ALLOWED`
    list, in review. A hit in `docs/retros/` is redacted to a placeholder, the only edit a
    retro gets.
  - `test/docs-screenshots.test.ts`: every file in `docs/screenshots/` is shown by README.md,
    `docs/guide/` or `docs/*.md`, and is under 200 KB.

Demo videos of a feature aren't part of the repo: they are recorded outside it, so neither a
PR nor CI carries them.

## UI

Build from shadcn/ui components in `web/src/components/ui/` (PRINCIPLES.md 11). To add one,
copy it from the shadcn/ui registry (`new-york-v4`) and change its `cn` import to
`@/lib/utils`. The Drawer and the Combobox are the exceptions: they are shadcn's Base UI ones,
copied from `base-nova` (`ui.shadcn.com/r/styles/base-nova/drawer.json`, `combobox.json`), since
the Radix style's Drawer is built on the unmaintained `vaul` and its Combobox needs `cmdk`
(ADR 0055); `shadcn add drawer` or `shadcn add combobox` here would bring those. A new
dependency is the Owner's call: ADR 0055 records the Owner's approval of `@base-ui/react`.
Check every change on a phone-sized screen first (PRINCIPLES.md 9).

Every UI change follows `docs/ux-principles.md` and `docs/design-language.md`, from the grill
on (`docs/agents/ux.md`). Each screen starts from the Storyboard of the Intent it serves, in
`docs/storyboards/`: the way through comes first, and a UI change updates its Storyboard before
its screens (ADR 0048). Each control is chosen from what the Owner is trying to do and the
size of its set, today and as it grows, by the decision guide at the head of the design
language's §2 (ADR 0047). A new pattern, component job or token goes into the design language
before any code uses it. Review treats a broken principle or rule as a blocking violation.

## Docs

A change that alters what a reader of the docs would see or do ships its docs in the same PR, and
a change with nothing to say says "no docs" and why (ADR 0049). How each step carries it, and the
rules for public text, are in `docs/agents/docs.md`.

The docs are the README, `docs/setup.md`, `docs/recovery.md`, this file, and the user guide in
`docs/guide/` with its pictures in `docs/screenshots/` as their tickets add them. Why things are
as they are stays in the records: `GLOSSARY.md`, `docs/adr/`, `docs/ux-principles.md` and
`docs/design-language.md`.

## Work flow

The roadmap is GitHub issues, worked with Matt Pocock's skills (`AGENTS.md`). Whatever reaches
`main` reaches the Host within the hour, so `main` must always pass.

The merge gate on each pull request is GitHub CI (ADR 0051): the CI and OSV-Scanner workflows
run on every pull request to `main`, and a PR merges when CI's `check` job and OSV-Scanner's
`scan` pass on its head commit. The `iphone` job (WebKit on an iPhone 14) runs and reports on
every run but doesn't gate: its failure fails neither the run nor `check`, which prints its
result and warns when it failed (the Owner, Dec 13: the iPhone checks should report without blocking; issue 565 makes
it blocking again once its flakes are fixed). Chromium on the Pixel 7 and on desktop gates. A new push to the PR cancels the run it replaces. Both workflows
run again on `main` after each merge, OSV-Scanner weekly too, and either can be started by hand.
`pnpm pr:gate <PR>` waits for that verdict and exits 0 only on a pass, so a merge is gated by
one command (ticket 313). An iPhone shard that hits its time limit is cancelled, and GitHub then
marks the whole run cancelled; the gate reads such a run's jobs and passes it when `check`
passed and only iPhone shards missed, naming them (ticket 603).
A hosted macOS job can wait in GitHub's queue and be cancelled with no runner and no step run.
The run still fails, since the job didn't run, but `check` and the gate both name it as the
queue's, not the change's (ticket 608); re-run it once.
Each browser shard installs Playwright's browsers and their libraries in two tries of two
minutes, so a slow Ubuntu mirror fails the install step by name, not a shard cut off mid-download
(ticket 602); re-run such a job once.
Before each push, the pre-push hook runs `pnpm check:changed` for each pushed commit locally
(PRINCIPLES.md 6); the browser tests as a whole run on GitHub.

On a pull request, CI runs only the tests the change can affect, by its blast radius (ticket
311, ADR 0051): docs run nothing, a unit test or a browser spec runs itself, a change to the
app runs the unit tests that import it, the tests that read the repo as text and every browser
spec (deleting app code runs every unit test), a browser helper runs the specs that import it
(every spec when none is found to), and config, the lockfile, workflows, hooks, `scripts/`, test
infrastructure or a file the rules don't know run everything. Picked browser specs run ten to a
shard, up to four. The run's summary on GitHub says what was picked and why.
Every run on `main` runs everything. The pre-push check runs the same plan for each pushed
commit (ticket 312), lint included, but leaves every browser spec it didn't touch to GitHub.

CI's `retros` job fails a pull request whose body closes a ticket (`Closes #n`) but which adds
no retro named for one of the tickets it closes, `docs/retros/<n>-<slug>.md`, n padded to three
digits (ticket 387, `scripts/retro-check.ts`). The `check` job needs it, so `pnpm pr:gate`
waits on it too. A PR that closes no ticket, such as a config change, needs none.

CI's `claude-code` job checks that list against the real Claude Code at the version pinned in
`src/server/claude-code.ts` (ticket 412, ADR 0053), on GitHub's runner only: it installs that
version with the checkout's npm, runs every launch flag in print mode with no account, searches
the program for the settings keys, hook events and variables, and installs Matt Pocock's plugin
for the skills the Stages, k-factory's own development (`BUILD_SKILLS`, the ones `AGENTS.md`,
`CLAUDE.md` and `docs/agents/` name, ticket 528) and Skills setup use; made-up names prove each part can see a gap. The plan runs it when a
change touches the list, `src/server/claude-launch.ts`, `src/shared/launch-options.ts`, the
check's scripts or `ci.yml`, and every run on `main` does. `scripts/claude-code-check.ts`
refuses to run anywhere but GitHub Actions: never run the real `claude` on a build box.

CI's `host` job runs the Host's own steps on a macOS runner (ticket 389, grill
`docs/grills/2026-12-14-macos-host-ci.md`), by `scripts/ci-macos-host.sh`: from a clean Mac it
follows `docs/setup.md` (clone, `install --dry-run`, `install`) and checks the server answers and
the LaunchAgents are loaded; `update` moves it to a newer commit; an update to a commit that
migrates the database and then never answers (`test/fixtures/host/forced-failure.ts`) must go
back with the code and the data (ADR 0052); between them, a fresh clone added as a Workspace
has its Session's stand-in Claude Code run, as the Bash tool would, `scripts/bootstrap.sh`,
`. scripts/env.sh`, `pnpm install`, Chromium, `pnpm check` and one browser spec (the whole of
`pnpm check:all` once ticket 623 makes the browser tests pass on macOS), then a worktree and a push
through the pre-push hook's local slot, and the Host's server must run on throughout (ticket
527, grill `docs/grills/2026-12-15-session-env.md`); and `uninstall --purge` must leave the runner's
LaunchAgents, Application Support, Logs, processes and tmux as they were before the install,
less what the Workspace's own tools wrote there. A
local bare repo stands in for GitHub, and `test/fixtures/host/` for Tailscale and Claude Code;
the real `gh` signs in with the job's token. The plan runs it when a change touches the
`k-factory` command or its helpers, the toolchain, the server's start on its data, the run's own
files, `docs/setup.md` or `ci.yml`, and every run on `main` does. It gates: install runs the
tests on the Host, so a test that fails on a Mac would stop the Owner's install. The script
refuses to run outside CI, as it changes the Mac's own LaunchAgents.

**Moving the pin**: in a pull request, set `CLAUDE_CODE_VERSION` to Claude Code's newest
`stable` release that is at least three days old (the npm package's `stable` tag), and nothing
else. The plan picks the check for it; merge when it passes, and when it fails, fix k-factory
or the list in the same PR, or keep the old pin.

A merge and its clearing up are one step (ADR 0049): GitHub deletes the PR's branch itself
(the repo's delete-on-merge setting is on), and the local branch and its worktree are removed
with the merge, never in a later cleanup.

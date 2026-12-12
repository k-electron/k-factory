# Contributing

## Toolchain

The checkout carries its own Node and pnpm (PRINCIPLES.md 10):

```sh
scripts/bootstrap.sh     # once, and after .node-version, packageManager or
                         # scripts/osv-scanner.sha256 change (also fetches OSV-Scanner)
. scripts/env.sh         # in each shell: puts .runtime/bin first on PATH
pnpm install
pnpm test:e2e:install    # once: Playwright's browser, into .runtime/
git config core.hooksPath .githooks   # runs pnpm check:changed before each push
```

Host dependencies for development: tmux and git.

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
- `pnpm check:all`: `pnpm check`, then the browser tests.
- `pnpm test:e2e`: builds, then drives the UI on a phone and on desktop with Playwright.
  Needs `pnpm test:e2e:install` once.
- `pnpm ci:local`: by hand, everything the CI and OSV-Scanner workflows run: the lockfile
  check, lint, typecheck, the unit tests, the browser tests and OSV-Scanner over
  `pnpm-lock.yaml` (an accepted finding goes in `osv-scanner.toml`). It fails when any step
  fails.
  `pnpm ci:local --comment <PR>` also posts the commit, each step's result and time, and the
  test counts on that PR; it refuses from a working tree with changes or from a commit that
  isn't the PR's head. It is not the merge gate; GitHub CI is (ADR 0051). OSV-Scanner is the
  binary `scripts/bootstrap.sh` fetched into `.runtime/`, checked against its pinned SHA-256
  before every scan.
- `pnpm format`: Biome, writing fixes.

## Tests

- `test/`: the server over HTTP and WebSocket, with real tmux on a throwaway socket and
  `test/fixtures/fake-claude.mjs` standing in for Claude Code.
- `e2e/`: the browser, against the production build. Phone first.

Demo videos of a feature aren't part of the repo: they are recorded outside it, so neither a
PR nor CI carries them.

## UI

Build from shadcn/ui components in `web/src/components/ui/` (PRINCIPLES.md 11). To add one,
copy it from the shadcn/ui registry (`new-york-v4`) and change its `cn` import to
`@/lib/utils`. Check every change on a phone-sized screen first (PRINCIPLES.md 9).

Every UI change follows `docs/ux-principles.md` and `docs/design-language.md`, from the grill
on (`docs/agents/ux.md`). Each control is chosen from what the Owner is trying to do and the
size of its set, today and as it grows, by the decision guide at the head of the design
language's §2 (ADR 0047). A new pattern, component job or token goes into the design language
before any code uses it. Review treats a broken principle or rule as a blocking violation.

## Work flow

The roadmap is GitHub issues, worked with Matt Pocock's skills (`AGENTS.md`). Whatever reaches
`main` reaches the Host within the hour, so `main` must always pass.

The merge gate on each pull request is GitHub CI (ADR 0051): the CI and OSV-Scanner workflows
run on every pull request to `main`, and a PR merges when CI's `check` job and OSV-Scanner's
`scan` pass on its head commit. A new push to the PR cancels the run it replaces. Both workflows
run again on `main` after each merge, OSV-Scanner weekly too, and either can be started by hand.
Before each push, the pre-push hook runs `pnpm check:changed` for each pushed commit locally
(PRINCIPLES.md 6); the browser tests as a whole run on GitHub.

On a pull request, CI runs only the tests the change can affect, by its blast radius (ticket
311, ADR 0051): docs run nothing, a unit test or a browser spec runs itself, a change to the
app runs the unit tests that import it, the tests that read the repo as text and every browser
spec, and config, the lockfile, workflows, hooks, `scripts/`, test infrastructure or a file the
rules don't know run everything. The run's summary on GitHub says what was picked and why.
Every run on `main` runs everything. The pre-push check runs the same plan for each pushed
commit (ticket 312), lint included, but leaves every browser spec it didn't touch to GitHub.

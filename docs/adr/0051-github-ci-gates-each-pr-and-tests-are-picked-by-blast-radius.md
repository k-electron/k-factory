# 51. GitHub CI gates each pull request, and tests are picked by the blast radius of a change

Spec #309, grill `docs/grills/2026-12-12-ci-blast-radius.md`. Until now each pull request waited
on `pnpm ci:local` on its head commit and on the pre-push hook's full `pnpm check:all`, every
test twice, on one 4-core build box; GitHub CI ran only after a merge (#250, #276). Runs had to
take turns, and on Dec 12 only three PRs merged in eight hours. The Owner, that day:

- Parallelize local testing; he accepts relaxing the local checks somewhat in favor of GitHub CI.

- Possibly choose which tests run, both locally and on GitHub, by the blast radius of each change.
- (He put this as a question, a suggestion rather than an order.)

## Decision

- **GitHub CI on the pull request is the merge gate.** `ci.yml` and `osv-scanner.yml` run on
  each pull request to `main`; a PR merges when CI's `check` job and OSV-Scanner's `scan` pass on
  its head commit. A new push cancels the run it supersedes. Both still run on `main` after every
  merge, every test, as the backstop, each merge with its own uncancelled run; OSV-Scanner weekly
  too. The repo is public, so the runners cost nothing. `pnpm pr:gate <PR>` waits for that
  verdict and exits 0 only on a pass, so agents gate a merge with a script in the repo (ticket
  313); it starts and posts nothing, since the runs already show on the PR. A CI run that ends
  in anything but success fails the gate (the ticket 603 pass for a missed iPhone shard went
  with issue 565).
- **Local checks stay before every push, lighter.** The pre-push hook runs `pnpm check:changed
--head <commit>` for each pushed commit (ticket 312): the blast-radius plan below for what the
  commit changes since its merge base with `origin/main` (a stale `origin/main` only widens it;
  none at all runs everything). Locally that is lint always (it takes a second), typecheck with
  any code, the unit tests the plan picks, and only the browser specs the change touched: every
  browser spec, when the plan asks for all, is left to GitHub. A docs-only push runs lint alone
  (under a second through the hook), a push of one spec runs that spec (about 8 seconds), and a
  change to config, `scripts/` or test infrastructure runs lint, typecheck and every unit test.
  The checks run on the checkout's files. `pnpm check:all` and `pnpm ci:local` still run
  everything, by hand.
- **Tests are picked by blast radius** of a change, on GitHub (ticket 311) and before a push
  (ticket 312), failing safe: when unsure, everything runs. `scripts/test-plan-lib.ts` holds
  the rules, a pure function of the changed files and the browser test sources. Issue 754
  (Dec 16, the simplification pass) cut them to three, first match per file:
  - Docs (Markdown anywhere, or anything under `docs/`) run lint and every unit test, and no
    browser. Every unit test, not none: some tests read docs by path (the roadmap, the design
    specimen), and finding them from their source was its own rule set.
  - A unit test runs itself; a browser spec, its snapshot or a helper in `e2e/` runs those
    specs (a helper, the specs that import it, directly or through other helpers), with lint
    and typecheck. A helper no spec is found to import runs everything: it may be read
    another way.
  - Anything else runs everything: the app, config, `scripts/`, test infrastructure, a deleted
    file, and a diff that can't be read or is empty.

  Three lists stay beside the rules, since a path filter on a job would need a third-party action
  or a workflow the gate can't see: `CLAUDE_CODE_FILES` runs the check against the pinned
  Claude Code (ADR 0053), `HOST_FILES` the Host job, and `LINUX_INSTALL_FILES` the Linux install
  job (ticket 811). On GitHub the change is the merge
  commit against its first parent, exactly what the PR changes on today's `main`; a `plan` job
  writes what it picked and why to the run's summary, and the other jobs run or skip by it.
  Every spec runs in four browser shards; picked specs run ten to a shard, up to four, so a
  one-spec change spins up one browser job. Every run on `main`, by hand or weekly runs
  everything, the backstop for anything a rule missed. Playwright's browser is cached on the
  lockfile.

  Before issue 754 the app ran only the unit tests that import it plus the "repo readers" (unit
  tests found to read files by path), a file in `e2e/` ran the readers that name it, docs ran
  only the readers that name them, docs screenshots and `osv-scanner.toml` had rules of their
  own, and WebKit ran only the walks for app code. Each rule saved minutes on some PRs; together
  they were 549 lines and a test file of 731 that every change to CI had to reason through.

- **The phone specs run in WebKit on an iPhone too** (ticket 391, grill
  `docs/grills/2026-12-13-iphone-webkit.md`), in an `iphone` job of their own beside the e2e
  shards, which keep Chromium on the Pixel 7 and desktop. The plan picks its specs as it does the
  e2e job's: the phone specs and Storyboard walks among the picked specs, and all of them when
  everything runs. Until issue 754, app code ran only the walks in WebKit, to spare runner time;
  it now runs every phone spec there in parallel shards, so a Safari-only break from app code is
  caught before the merge, at the cost of more WebKit runs that can flake. A test WebKit can't run passes `chromiumOnly(why)`
  (`e2e/engines.ts`) and the `iphone` project leaves it out. The `iphone` job installs the
  browsers as the e2e job does, past a third-party apt source that is down (#489). From
  Dec 13 it reported but didn't gate (the Owner: the iPhone checks should report without blocking) while WebKit on
  GitHub's runner was flaky; once its flakes were fixed, issue 565 made it gate again.
- **The Host's own steps run on a macOS runner** (ticket 389; superseded by ADR 0065 on Dec 15:
  every job now runs on Linux, the Workspace check moved there, and install, update, rollback
  and uninstall are checked on the Owner's Mac, not in CI) (grill
  `docs/grills/2026-12-14-macos-host-ci.md`). The Host is a Mac and every other job is Ubuntu,
  so a `host` job on `macos-latest` installs from a clean runner by `docs/setup.md`, updates to
  a newer commit, goes back from one that migrates and then never answers, and uninstalls with
  `--purge`, comparing what it left with the runner before (`scripts/ci-macos-host.sh`).
  Tailscale and Claude Code are stand-ins (`test/fixtures/host/`), GitHub a local bare repo.
  The plan picks it from the files that can move those steps (`HOST_FILES`), and every run on
  `main` runs it; `check` counts it, since install runs the tests on the Host.
- **Parallel local runs take one of a few slots** (ticket 312). Two runs in different checkouts
  share no port, temp folder or tmux socket: `test/harness.ts` starts each server on port 0, in
  its own `mkdtemp` folder, with tmux on a socket named after the test process's id and a
  counter, and Playwright runs those harnesses in its worker processes, with no fixed port. What
  they share is the CPU, and timing tests fail when a 4-core box runs too many at once. So
  `scripts/local-slot.ts` gives each run one of `KF_LOCAL_SLOTS` (2 by default) lock folders
  under the temp folder. Each is made in a folder of its own with its holder's process id and
  renamed into place, which works the same on macOS and Linux (`flock` isn't on macOS); a slot
  whose holder died is taken over, and a run that finds every slot taken says so and waits.
  Two runs in one checkout still share `dist/web` and `test-results/`, so each agent works in
  its own worktree.
- **Principle 6 holds.** It asks for local building and testing, which stays, and for GitHub CI
  on merges to `main`, which stays. Its first wording gave the reason, that GitHub CI runs should not be spent needlessly;
  on a public repo a PR run wastes nothing, and the Owner has asked for this. The principles
  stay as the Owner wrote them; only PRINCIPLES.md's "How this repo applies them" changes.

## Considered Options

- **Keep `pnpm ci:local` as the gate, in parallel slots.** Two at once on 4 cores is the most the
  box takes without timing tests failing under load, and every PR still runs every test twice.
- **`flock` for the local slots.** Simple, but not on macOS out of the box, where the Host runs.
- **GitHub CI on PRs without a local check.** Faster still, but a push would reach GitHub
  untested, against principle 6.
- **`pull_request_target`.** It runs with the repo's secrets on a fork's code; `pull_request`
  needs none.

## Consequences

- A merge needs GitHub: when Actions is down, merges wait (or `pnpm ci:local` stands in, by the
  Owner's word).
- A PR opened before this change runs nothing on GitHub until its next push.
- A browser test can now break only on GitHub; the PR shows it before the merge.
- A push of a branch other than the one checked out is planned from its own commits but checked
  on the checkout's files.
- A slot whose holder's process id is reused before the next run looks stays taken until that
  process ends; at worst a lost race between two runs taking over one dead slot lets one run
  too many through.

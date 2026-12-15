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
  in anything but success passes the gate only when its `check` job passed and every job that
  missed is a non-blocking iPhone shard (ticket 603).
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
  the rules, a pure function of the changed files and the test sources; first match per file:
  - Markdown is docs and runs no suite, unless a repo reader names it (its file name, or a
    folder it reads whole): then those readers run.
  - Config, the lockfile, workflows, hooks, `scripts/` and test infrastructure (`package.json`,
    `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.node-version`, both `tsconfig.json`s, the Vite,
    Vitest, Playwright, Biome and shadcn configs, `.github/`, `.githooks/`, `scripts/`,
    `test/harness.ts`, `test/sources.ts`, `test/fixtures/`) run everything.
  - `src/` and `web/` are the app: the unit tests that import the file (Vitest's own module
    graph, `vitest related`), the repo readers, and every browser spec, since every spec drives
    the whole built app and no map from components to specs would stay true. Deleting a file
    there runs every unit test: `vitest related` can't be given a file that is gone, so the
    tests that imported it would never be picked.
  - A unit test runs itself, with the repo readers; a browser spec runs itself; another file in
    `e2e/` runs the specs that import it, directly or through other helpers, and every spec when
    none is found to (it may be read another way); a snapshot runs its spec, and a docs
    screenshot (`docs/screenshots/`) the spec that makes it with the check that every picture is
    shown (ticket 296). A file in `e2e/`
    runs only the repo readers that name it, as docs do (ticket 312): no reader reads `e2e/`
    today, and running all of them cost a push 26 seconds.
  - `osv-scanner.toml` runs no suite: OSV-Scanner runs on every PR anyway.
  - Anything else runs everything, and so does a diff that can't be read or is empty.

  Repo readers are unit tests that read the repo's files by path instead of importing them
  (`import.meta.dirname`, `./sources`, `process.cwd()`, or a file call on a quoted path), found
  from their source on each run so a new one is never missed; they run with any change to the
  app or the unit tests, and lint and typecheck run with any code change. A test's own text can
  make it look like a reader (a made-up path in a string), which only runs it more often. On GitHub the change is the merge
  commit against its first parent, exactly what the PR changes on today's `main`; a `plan` job
  writes what it picked and why to the run's summary, and the other jobs run or skip by it.
  Every spec runs in four browser shards; picked specs run ten to a shard, up to four, so a
  change to a helper most specs use (`e2e/session.ts` picks about 37) isn't one long shard.
  Every run on `main`, by hand or weekly runs everything, the backstop for anything a rule
  missed. Playwright's browser is cached on the lockfile.
- **The phone specs run in WebKit on an iPhone too** (ticket 391, grill
  `docs/grills/2026-12-13-iphone-webkit.md`), in an `iphone` job of their own beside the e2e
  shards, which keep Chromium on the Pixel 7 and desktop. The plan picks its specs as it does the
  e2e job's, but narrower: a phone spec, its snapshot or a helper runs those phone specs and
  Storyboard walks in WebKit too; WebKit's own setup (`playwright.config.ts`, the lockfile,
  `package.json`, `ci.yml`) runs all of them; app code and other infrastructure run only the
  walks; docs and unit tests none; anything unknown, and every run on `main`, all. A Safari-only
  break from app code is so caught by `main`'s run at worst, one merge late, rather than doubling
  the browser time of nearly every PR. A test WebKit can't run passes `chromiumOnly(why)`
  (`e2e/engines.ts`) and the `iphone` project leaves it out. The `iphone` job installs the
  browsers as the e2e job does, past a third-party apt source that is down (#489). Since
  Dec 13 it reports but doesn't gate (the Owner: the iPhone checks should report without blocking): the job has
  `continue-on-error`, and `check` prints its result, warns when it failed and leaves it out of
  the verdict, while WebKit on GitHub's runner is flaky. Issue 565 makes it blocking again.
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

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
  313); it starts and posts nothing, since the runs already show on the PR.
- **Local checks stay before every push, lighter.** The pre-push hook runs lint, typecheck and
  the unit tests, and leaves the browser suite to GitHub. `pnpm check:all` and `pnpm ci:local`
  still run everything, by hand.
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
  - A unit test runs itself; a browser spec runs itself; another file in `e2e/` runs the specs
    that import it, directly or through other helpers, and every spec when none is found to (it
    may be read another way); a snapshot runs its spec.
  - `osv-scanner.toml` runs no suite: OSV-Scanner runs on every PR anyway.
  - Anything else runs everything, and so does a diff that can't be read or is empty.

  Repo readers are unit tests that read the repo's files by path instead of importing them
  (`import.meta.dirname`, `./sources`, `process.cwd()`, or a file call on a quoted path), found
  from their source on each run so a new one is never missed; they run with any code change,
  and lint and typecheck run with any code change too. On GitHub the change is the merge
  commit against its first parent, exactly what the PR changes on today's `main`; a `plan` job
  writes what it picked and why to the run's summary, and the other jobs run or skip by it.
  Every spec runs in four browser shards; picked specs run ten to a shard, up to four, so a
  change to a helper most specs use (`e2e/session.ts` picks about 37) isn't one long shard.
  Every run on `main`, by hand or weekly runs everything, the backstop for anything a rule
  missed. Playwright's browser is cached on the lockfile.
- **Principle 6 holds.** It asks for local building and testing, which stays, and for GitHub CI
  on merges to `main`, which stays. Its first wording gave the reason, that GitHub CI runs should not be spent needlessly;
  on a public repo a PR run wastes nothing, and the Owner has asked for this. The principles
  stay as the Owner wrote them; only PRINCIPLES.md's "How this repo applies them" changes.

## Considered Options

- **Keep `pnpm ci:local` as the gate, in parallel slots.** Two at once on 4 cores is the most the
  box takes without timing tests failing under load, and every PR still runs every test twice.
- **GitHub CI on PRs without a local check.** Faster still, but a push would reach GitHub
  untested, against principle 6.
- **`pull_request_target`.** It runs with the repo's secrets on a fork's code; `pull_request`
  needs none.

## Consequences

- A merge needs GitHub: when Actions is down, merges wait (or `pnpm ci:local` stands in, by the
  Owner's word).
- A PR opened before this change runs nothing on GitHub until its next push.
- A browser test can now break only on GitHub; the PR shows it before the merge.

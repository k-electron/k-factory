# Grill: GitHub CI gates each PR, and tests are picked by blast radius (ADR 0051)

12 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the Owner's asks summarized here, PRINCIPLES.md, VISION.md,
CONTRIBUTING.md, AGENTS.md, the workflows, `scripts/ci-local.ts`, `test/harness.ts`, issues #250,
#276 and #302, and what the build box did that day. The calls the agent made are marked
**(call)**; the spec is #309.

## The Owner's asks, summarized

Dec 12, after only three PRs merged in eight hours behind the local gate:

- (1) Parallelize local testing; he accepts relaxing the local checks somewhat in favor of GitHub CI.
- (2) Possibly choose which tests run, both locally and on GitHub, by the blast radius of each change.
- (He put this as a question, a suggestion rather than an order.)

Still standing: PRINCIPLES.md 6, which the Owner first wrote as "Build and test locally more;
GitHub CI/CD on project-level branch merges, to avoid wasting CI", and, as the repo went public,
a reminder that the CI strategy still has to be smart. The development environment's rule:
both the product and the development environment, scripts included, belong in the repo.

## What is there today

- **The gate** is `pnpm ci:local --comment <PR>` on the PR's head commit: lockfile, lint,
  typecheck, every unit test, every browser test and OSV-Scanner, on the 4-core build box.
- **The pre-push hook** runs `pnpm check:all`, every test again, before each push.
- **GitHub CI** (`ci.yml`, 2 unit shards and 4 e2e shards, about 4 minutes) and OSV-Scanner
  run only on `main` after a merge, weekly and by hand. The repo is public, so the runners are free.
- **The harness** (`test/harness.ts`) starts each test's server on port 0, in its own
  `mkdtemp` folder, with tmux on a socket named after the process and a counter, so two runs
  don't share a port, a folder or a tmux server. What two runs on one box do share is the CPU.

## Questions and answers

1. **What gates a merge now?** GitHub CI on the pull request: the `check` job of CI and
   OSV-Scanner's `scan` pass on the PR's head commit. `pnpm ci:local` stays, by hand.
2. **Doesn't a PR run break principle 6?** **(call)** No. Principle 6 asks for local building
   and testing, which stays before every push, and for GitHub CI on merges to `main`, which stays
   as the backstop. Its reason was that GitHub CI runs should not be spent needlessly; on a public repo the runners are free,
   and the Owner has now asked to relax local and lean on GitHub CI instead. The principles are the
   Owner's and stay as written; only PRINCIPLES.md's "How this repo applies them" changes, and
   ADR 0051 records why.
3. **What does pre-push run?** First (ticket 310): `pnpm check`, no browser suite. Then (ticket
   312): the blast-radius plan for the pushed commits, with only the browser specs the push
   touched. **(call)** Locally the whole browser suite never runs on a push; GitHub runs it.
4. **Import graph or a map from areas to specs?** **(call)** Both kinds of test differ:
   - Unit tests import what they test, so Vitest's own module graph (`vitest related`) picks
     them, kept current by the tool. Some tests read the repo's files as text instead (the
     source scans, the contrast and motion checks on `index.css`, the design-language checks);
     no import reaches them, so they run on every code change, found from their source text so
     a new one is never missed.
   - Browser specs drive the whole built app through a page, so nothing ties a component to a
     spec. A hand-kept map would go stale without failing anything, the unsafe direction. So a
     change to the app runs every spec on GitHub, and a change to specs or their helpers alone
     runs those specs.
5. **What runs everything?** Config, the lockfile, workflows, hooks, `scripts/`, the harness, its
   fixtures, and any file the rules don't know. When unsure, run more.
6. **What is docs-only?** Markdown, unless a test that reads the repo names it (as
   `docs/design-language.md` is): then those tests run. Pictures under `docs/` are not docs to
   the rules (screenshots may be test baselines), so they run everything.
7. **Does OSV-Scanner pick by blast radius?** **(call)** No: it runs on every PR. It takes
   seconds, and a vulnerability published since the last merge should stop a PR, not wait for
   Monday.
8. **What diff does GitHub use?** The merge commit it checks out, against its first parent:
   exactly what the PR changes on today's `main`. Runs on `main`, by hand and weekly run
   everything.
9. **Concurrency?** One group per PR, cancelling a superseded run; on `main` one group per
   commit and never cancelled, so each merge keeps its own verdict. **(call)**
10. **Caching?** pnpm's store already; Playwright's browser too, keyed on the lockfile (ticket
    311).
11. **Parallel local runs?** The harness already isolates runs (port 0, `mkdtemp`, a tmux socket
    per process). The shared resource is the CPU, so runs take one of a few local slots (2 by
    default, `KF_LOCAL_SLOTS`), as `mkdir` locks that work on macOS and Linux and free a dead
    holder's slot (ticket 312). Two runs in one checkout still share `dist/web` and
    `test-results/`; each agent works in its own worktree.
12. **How does an agent gate a merge?** `pnpm pr:gate <PR>` (ticket 313) waits for both verdicts
    on the head commit; the runs show on the PR, so it posts nothing.
13. **What of #302?** **(call)** Closed as superseded: it held "no PR trigger" as principle 6.
    Its `docs/setup.md` cleanup (no `gh auth setup-git` for a private repo) moves into ticket
    310, and its trigger test is replaced by one that requires the PR trigger.
14. **Branch protection?** Not needed for agents, who gate with the script. The Owner may add
    required checks (`check`, `scan`) in the repo's settings; nothing depends on it.

## Tickets

#310 (PR CI is the gate, pre-push runs `pnpm check`), then #311 (GitHub picks tests) and #313
(`pnpm pr:gate`), then #312 (pre-push picks tests, in local slots).

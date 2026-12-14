# Retro: ticket 576, the roadmap generator and builder scan run from the repo, deterministic and tested (this PR)

**Went well**

- A parity check before any commit: the cloud generator and the port ran on the same captured
  GitHub data and the same clock, and their documents had the same content hash on the first
  run. The tests then pin the behaviour in the repo, where Python can't run.
- The worktree scan is tested against real git worktrees in a temporary clone, so stages from
  commits, changes, PRs and CI are read the way a box reads them.

**Went badly**

- The port was written before its tests, against the parity check; the tests went in first in
  the history, but they were not what drove the code. Three Python habits needed care to match:
  `json.dumps(sort_keys=True)` sorts number-like keys as text (JavaScript puts them first),
  `sorted(reverse=True)` keeps equal items in order (a reversed ascending sort doesn't), and
  `round` rounds half to even.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the scripts live under `scripts/roadmap/`, out of `src/`; no token, host or personal
  path in them; the box name defaults to `main` rather than the machine's name. Two string
  maximums written as ternaries became one `latest` helper.
- Spec: deterministic output, tests for sequencing, handoff phases and the worktree scan, the
  stack's own tools only, and CONTRIBUTING on running it by hand. Call: the search-API fallback
  for boxes without repo access is dropped.

- The push's own check: inside a git hook, git sets `GIT_DIR` to the pushing repo, so the
  scan's `git -C` calls read it instead of each clone. The scan and the order fallback now run
  git with the repo's `gitEnv`, which #578's hooks need; a test sets `GIT_DIR` and scans.

- The macOS Host job: on a Mac the temporary folder is under `/var`, a symlink to
  `/private/var`, so a worktree and the process working in it were named by different paths and
  the scan missed it. The scan now follows symlinks on both sides (`realPath`), for the clones
  it finds too; a test passes the process's folder through a symlink.

**UX drift:** none; no page changes here (the page is #577).

**Way through:** no step changes.

**Did the docs drift?** CONTRIBUTING's everyday commands and the builders guide's dashboard
section say how to run it; the grill records the calls for #532. The branch and worktree go
with the merge.

**Change**

- Run a new scan's tests with paths that differ only by a symlink; the Mac is where it runs.
- When porting, capture real inputs once and compare outputs byte for byte before writing tests;
  it finds the language's quiet differences that hand-written cases miss.

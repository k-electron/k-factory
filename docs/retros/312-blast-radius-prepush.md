# Retro: ticket 312, the pre-push check runs only what a push can affect, in one of a few local slots (this PR)

**Went well**

- The local run is one more pure function over ticket 311's plan (`localRun`), so what a docs
  push, a spec push or an app push runs here is a unit test each; one test on a made-up repo
  with a stand-in `pnpm` proves the diff against the merge base with `origin/main`.
- Timing the hook on a made-up commit showed where a push's seconds went: all eighteen repo
  readers ran with a one-spec change and took 26 of them. A change in `e2e/` now runs only the
  readers that name it, and a one-spec push takes about 8 seconds, a docs-only push under one.

**Went badly**

- The plan's own tests looked like readers of every ADR and browser file: made-up sources in
  them wrote `"docs", "adr")` and `"e2e")` as text, so each such push ran them. Found only by
  timing a real push, not by any test.

**What review found:** merging ticket 311's review fixes from `main` brought the rule that
deleting app code runs every unit test, but the pre-push plan never passed the rules what a
commit deletes, so a deleted module ran no unit test before a push. It now reads the pushed
commit's deletions from git, as GitHub's plan does (Red, then Green). An unimported browser
helper runs every spec on GitHub and, like any file in `e2e/`, only the readers that name it.

**UX drift:** none; no screen changes.

**Change**

- After changing what a push runs, time the hook on a made-up docs commit and a made-up spec
  commit, and read its "Why" lines, before calling it done.

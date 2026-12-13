# Retro: issue 481, long-frame checks count the page's work, not the runner's stalls (this PR)

A direct fix. PR #460 (ticket 422) added Up's crossover frame checks; GitHub's loaded runners
failed them at 136 to 152 ms on main twice, and held #463 and #467 back.

**Went well**

- A Chrome trace of the failing moves settled the cause before any fix: a frame 139 ms long by
  the clock spent 12 ms on the main thread's CPU, and the board's draw took 15 to 19 ms. The
  product held no long frame; the checks counted the time the runner kept the page off the CPU.
- The Red test makes a loaded runner on demand: it stops the page's renderer processes mid-frame,
  as a busy runner does, so the failure shows on any machine rather than only on GitHub's.
- Every long-frame check goes through one reader (`readBlocks` in `e2e/motion.ts`), so the fix
  reached all of them, Up's and the flair and walk checks alike, with no spec touched.

**Went badly**

- #470 narrowed the crossover window to leave out the board's first draw, on the guess that the
  draw was the long frame. The trace shows it wasn't; the guess would have loosened what rule 10
  counts without fixing the failure. #470 is closed as superseded.
- The first agent on this track stopped mid-Green; the next one picked it up from the worktree and
  the issue, which held enough to go on.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. Fixed: the frame checks registered a stop of the trace on every check
  rather than once per test, a check with no long frame stopped and restarted the trace for
  nothing, and the helper that keeps tasks had a name that said nothing (`keep`). Kept: the two
  busy loops in the spec, each a few lines with a different job.
- Spec: issue 481's three asks hold (CPU time from a trace, the 100 ms bound unchanged, every
  check). Kept as needed, not creep: the crossover check waits for the entrance to settle before
  reading, so the entrance check after it finds its frames in the trace. A frame the trace misses
  keeps its clock time, so nothing goes uncounted.

**UX drift:** none; no screen changes.

**Way through:** no Storyboard changes.

**Did the docs drift?** Design language 1.6 rule 10 now says a block is the page's main-thread
work, counted from a Chrome trace, with the clock kept for a frame the trace misses. The branch
and worktree go with the merge.

**Change**

- When a timing check fails only on GitHub, take a trace of the failing step before changing what
  the check counts: the clock alone can't tell the page's work from the runner's load.

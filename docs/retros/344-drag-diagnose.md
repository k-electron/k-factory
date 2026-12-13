# Retro: issue 344, a drag onto Diagnose sometimes started nothing (this PR)

**Went well**

- Probing before fixing found two causes, not one. Logging what the chip in the air said as
  the mouse let go split the failures: in some it said nothing, in others it said "Start
  Diagnose" and still no Move reached the Host. Logging the board frame by frame then showed
  the whole board scrolling up under the held chip once the pointer reached the Diagnose stop:
  the stop sat within a fifth of the board's height of its bottom edge, where dnd-kit's
  auto-scroll moves the board. On a loaded runner the drop came late enough that the stop had
  gone from under the pointer.
- The Red is deterministic: the test now checks its stop is clear of that band before it drags,
  which failed every run on the old window. The old test failed 8 to 16 times in 40 on 8
  workers; with the fix the Diagnose drag passed 40 of 40, and the whole drag spec 20 times
  over on phone and desktop (200 runs) on 8 workers.
- Every drag in the spec now lets go only once the chip in the air says what the drop does,
  which is what the Owner waits for too, and closes the second gap: dnd-kit drops on the stop
  the board last drew, which can lag the pointer on a busy machine.

**Went badly**

- The test's comment already said the taller window was there to avoid scrolling mid-drag, but
  nothing checked it, so the auto-scroll band went unnoticed until a loaded runner found it.

**What review found**

- See the PR's Review section.

**UX drift:** none; tests only. Auto-scrolling the board while a chip is held near its edge is
how the Owner reaches a stop below the fold, and stays.

**Did the docs drift?** CONTRIBUTING's Tests section now says how a spec drags. The branch and
worktree go with the merge.

**Change**

- A drag in a test lets go on what the screen says the drop will do, never straight after the
  last move.

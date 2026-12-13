# Retro: issue 422 follow-up, Up's crossover check counted the board's first draw (this PR)

**Went well**

- `holdUpFirstDraw` made the CI-only failure happen every time: a board drawn 150 ms late fails
  the check at 138 to 161 ms, the same as main's CI (152) and PR 467's (142).
- The fix is in the measuring alone, and the bug it was written for is still caught: with the
  sheet drawn as the board crosses over, the test fails on "the sheet waits for the board".

**Went badly**

- PR 460 measured from the tap, though rule 10 already said a page's first draw comes before
  anything moves. Its runs passed 40 of 40 here, on a quiet box, and the gap showed only on CI
  after the merge, failing main twice and another PR's gate once.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. A crossover the browser skips (hidden page, no View Transitions) has
  no first frame, and every frame is counted then, which is the stricter way.
- Spec: issue 422's criteria still hold: no frame of Up blocks 100 ms while it moves, and the
  sheet waits for the board.

**UX drift:** none; the app doesn't change.

**Way through:** no change.

**Did the docs drift?** Design language §1.6 rule 10 said a page change is counted until it has
crossed over; it now says from its first frame. The branch and worktree go with the merge.

**Change**

- A frame check on a page change gets `holdUpFirstDraw` on the new page from the start, so it
  can't count the first draw by mistake.

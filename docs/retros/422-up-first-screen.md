# Retro: issue 422, Up from a Session draws the board, then slides the sheet up (this PR)

**Went well**

- Listing the long animation frames of the move with their scripts and times, beside when the
  page change started and ended and when the sheet attached, showed the whole cost was the View
  Transition's callback: the board and the open sheet drawn in the crossover's one frame.
- The first fix drew the sheet a frame after the board, still inside the crossover, and the
  same listing showed that frame at 100 to 380 ms: the sheet costs two or three times as much
  drawn under a running View Transition as drawn from a chip tap (20 to 60 ms of blocking).
  Waiting for the crossover to end (`afterPageChange`) brought it to the chip tap's cost.
- The Red check is about the order, which no load changes: the sheet is not drawn while the
  page still crosses over. It failed every run before the fix; the long-frame bound rides
  beside it.

**Went badly**

- The first long-frame check counted every frame of the move, the sheet's own first draw
  included, and failed one run in eight under a load average of 8 on four cores. That frame
  comes after the board has landed and before the sheet moves, so rule 10 doesn't count it, as
  it doesn't count a page's first draw; a new helper, `longestBlockWhileCrossing`, counts the
  crossover, and `longestBlockFromEntrance` the slide. The walks still time the whole tap, the
  sheet's draw included, as they do a chip tap.
- The Route out of the sheet, the second half of the acceptance's way out, waits on 419 (its PR
  waits on the Owner), so the Storyboard 4 walk stops at the sheet.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: two comments said "on a phone" for headless figures; fixed. `data-page-move` is
  spelt in three e2e files; left, as `session.ts` already spells it and one more doesn't earn a
  shared constant.
- Spec: the walk takes Up and stops at the sheet (419); Storyboard 2's Up is measured by its own
  e2e check rather than by walk 2, whose budget counts to the Reading view.

**UX drift:** a rule the docs didn't have: what opens over a page that has just arrived waits
for the crossover. Design language §1.6 rule 5 now says so.

**Way through:** no tap added. Storyboard 4's walk now takes Up (6 taps), Storyboard 5's goes Up
back to the sheet (3).

**Did the docs drift?** Storyboard 2's move table still said Up went to the board (stale since
ticket 400); fixed here with the gap 422 rows of Storyboards 4, 5, 6 and 11 and the walks'
notes. The branch and worktree go with the merge.

**Change**

- Before writing a long-frame bound, list the frames of the move with their start and end beside
  when each motion starts: it tells which frames rule 10 counts, and so which helper to use.

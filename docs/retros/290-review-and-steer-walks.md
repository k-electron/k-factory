# Retro: ticket 290, Storyboards 5 to 9 are walked on a phone (this PR)

**Went well**

- The helper and the made-up world from 289 took five more Intents with one change to the
  helper, shown failing in its own test first: an AlertDialog's action draws as a Button under
  the dialog's own slot, so the walk saw no default in Storyboard 9's Finish dialog, and would
  have missed a second default drawn the same way.
- Each first-screen claim the walks reach held: the Route or Start as the sheet's one default
  (6, 7), the Session below the first screen (5, gap 179), the Add a decision form below it
  (8, gap 255), and Finish as the default in both the sheet and its dialog (9).

**Went badly**

- Four of the five walks stop short of their as-built budget, each at the first move that
  breaks §1.6: Route and Start into a Session redraw the sheet now and then (#419, fixed in
  PR #420, which this track may not merge), and any sheet that shrinks or closes shifts layout
  (Close 0.92, Finish 1.54: #191). Walk 4 met #419 first; Storyboards 6 to 9 all pass a sheet, so
  #191 and #419 gate most of the Steer walks.
- Storyboard 5's world was wrong in a way only seeding it showed: a Build Idea's open Tickets
  are its Child Ideas, so its sheet says "2 children are still open" and has no default at all.
- The world's Session wait looked for a slash command; Review's Prompt doesn't start with one.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the five walks repeat their board step and their landing; kept, as in 289, so each
  walk reads as its Storyboard. Walk 5 seeds its Tickets itself, as no other walk needs them. A
  comment wrapped short; fixed.
- Spec: the ticket asks for each walk at its as-built budget; the walks hold the budget up to
  where they stop, and each Storyboard's walk section names the ticket that lets it go on (the
  same call as walk 4 in 289). The helper change is said on the ticket and made once, for 291 and
  292 too. Storyboard 8's as-built budget missed a scroll (back up to Close); corrected.
- The outside review grades the pictures from a fresh context, later: the pictures and the
  Storyboards are kept outside the repo for it.

**UX drift:** no new ticket. The differences met are #191, #255, #257, #366 and #419, each now on
its Storyboard's Gaps table where it wasn't.

**Way through:** Storyboards 5 to 9 say what their walks walk, and where each stops and why.

**Did the docs drift?** The Storyboard index says a dialog's action counts as a default and that
a walk stops before a move that breaks §1.6. The branch and worktree go with the merge.

**Change**

- Seed a walk's world and look at its sheet before writing the steps: the world the Storyboard
  was drawn from may hold more than its words do.

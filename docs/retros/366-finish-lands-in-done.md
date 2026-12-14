# Retro: ticket 366, finishing an Idea closes its sheet and lands its chip in the opened Done fold (this PR)

**Went well**

- Every Finish already went through `FinishConfirmation`, so one `onFinished` from the board
  made a Route, Move to's Done and a drop on Done land alike, and a failed Finish, which throws
  first, keeps the sheet and its Callout as built.
- The board's glide and the Device's Done-open value were already there; the Storyboard 9 walk
  now runs to the outcome in its three-tap budget, its move from the AlertDialog to the board
  judged smooth.

**Went badly**

- The desktop runs of `routes.spec` found what the phone specs couldn't: on a wide screen a line
  left with no Idea at work folds under Empty Flows (ticket 500), so the chip landed out of view.
  The line a Finish empties now stays among the busy lines until the board is left.
- Eight older specs closed the sheet and opened the Done fold by hand after a Finish, or pressed
  the old Button names; each now checks the new landing instead.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the question's words come from the Stage the Idea is at, as `Keep it at {Stage}`
  names it; `answerFinish` matches a Button's whole name, since `Finish` is now a prefix of
  `Finish and close Sessions`.
- Spec: no Session running: the sheet closes and the chip shows in the opened fold, kept on
  reload; with one running: the three Buttons, each doing what it says; a drop on Done lands the
  same; a Done Idea's sheet leads with `Move back to Grill`, its one default, which returns it.
  Reduced motion is the board's glide's own fade, as built. The grill's call against the issue:
  Move back is default, as Storyboard 9 step 4 draws it.

**Findings that affect real use:** none new.

# Retro: ticket 291, Storyboards 10 to 13 are walked on a phone (this PR)

**Went well**

- Capture walks whole: Home, the card, the field, the thought typed and Add Idea, 3 taps, every
  move held to §1.6, the chip by its title in the queue.
- One helper change, shown failing first: a walk can take one fork of a Storyboard, named by its
  `way`, so Storyboard 11's Redirect it, Carry on and Close it can each be a walk without their
  pictures or test names colliding.
- The made-up world took a lost-GitHub notes edit (Storyboard 13) and an exited Session (11) in a
  few lines each, from the stand-ins the older specs already use.

**Went badly**

- Three of the four walks stop short, as in 290: Recover's switch to its pane jumps the sheet's
  height (#191), Dismiss drops the note at once (#363), and Up from a Session takes a long frame
  now and then (#422). Storyboard 11's main line can't start until #422 closes.
- Two differences no ticket named: an Exited or Stopped Session's page keeps Send as a second
  default beside Carry on (filed #427), and a redirect that wraps moves the page on Send as the
  Compose field shrinks back (filed #428). The redirect walk sends one line meanwhile, said in its
  note and its Storyboard, so the gap stays in sight.
- The first run walked a blank page: this worktree had no built app. Build before the first walk.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nine walks now land on the board or a Session the same way (`/w/` or `/s/` and the
  first id); a shared landing in the world would remove it, but it would touch other tickets'
  walks, so it is left until one change can take every walk at once. Walk 11's world is one named
  function, kept for what it says.
- Spec: the helper change is said on the ticket and made once. Walks hold their as-built budgets
  up to where they stop, each Storyboard naming why. Storyboards 11 and 12 counted Back and the
  chip to reach the sheet; since ticket 400, Up goes straight to it, a tap less, corrected.
- The outside review grades the pictures from a fresh context, later: the pictures and the
  Storyboards are kept outside the repo for it.

**UX drift:** #427 and #428, both linked from Storyboard 11's Gaps table.

**Way through:** Storyboards 10 to 13 say what their walks walk; 11 and 12 count Up, not Back
and the chip.

**Did the docs drift?** The Storyboard index says a fork is a walk of its own, named by its way.
The branch and worktree go with the merge.

**Change**

- Before writing walks in a new worktree, build the app once (`pnpm build`), so the first failure
  is about the Storyboard and not an empty page.

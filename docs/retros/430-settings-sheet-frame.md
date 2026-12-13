# Retro: issue 430, Workspace settings opened in one long frame (this PR)

**Went well**

- A profile of the tap named the cost in a few lines: Radix's closed Select renders its whole
  list into a fragment of its own, to know what its trigger says, so 42 Selects drew about 200
  items and attached React's listeners to 42 portals in the sheet's first frame. Drawing each
  list on its first open, and naming the value in the trigger, took the frame from 110 to 260 ms
  to 21 to 92 ms headless, about what an Idea's sheet costs.
- A guard went in with the Red: an Override shows "Global (…)" until chosen, saves the choice and
  unsets it, so the Selects drawn another way still say and do the same.

**Went badly**

- Under four parallel workers at a load average of 7 the check failed six runs in eight; run
  alone it passed eight of eight. The sheet's first draw is counted (as walks count a chip tap's)
  and sits near the bound on a starved box. #357 shows far fewer Selects and will widen the gap.
- A closed Launch option Select no longer picks a value by typing its first letter until it has
  opened once: Radix's typeahead reads the list, which isn't drawn yet. Opening it still does.

- The gate failed on a test this PR didn't change: "the Dialog's own Close" failed 4 of 16 on
  main too. Back from a new Workspace's board stayed on the board: Home drew again while the
  crossover captured, the Dialog's entry already replaced, and opened the board a second time.
  A crossover held for 1.5 s with a state change during it shows that every time; the board now
  opens once. Issue 443 (#451) fixed the same thing on main meanwhile, so the merge keeps main's
  fix in `HomePage` and both tests, which come at it from two sides.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard; the typeahead loss above is listed in the PR.
- Spec: both criteria met: the phone check, and Storyboard 15's walk through the sheet, Delete's
  AlertDialog and Home, with its Gaps row dropped.

**UX drift:** a rule the docs didn't have: a sheet with many Selects draws their lists on first
open. Design language §1.6 rule 10 now says so.

**Way through:** no change; the walk now holds 3 taps to a deleted Workspace.

**Did the docs drift?** Storyboard 15's moves row and walk still named the long frame; fixed. The
branch and worktree go with the merge.

**Change**

- An effect that changes the address should run once: reading history in a render races with a
  View Transition that hasn't yet drawn the new page.

- Profile the tap before shaping the fix: the cost was in a library's closed state, not in the
  sheet's own parts, and a staggered draw would have moved the sheet's top edge for nothing.

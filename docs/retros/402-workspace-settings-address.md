# Retro: issue 402, Workspace settings has an address, and Back closes New Workspace (this PR)

**Went well**

- Workspace settings needed nothing new: it is a sheet over the board like an Idea's, marked as
  opened from the board, and closes by `closeTo` as ADR 0044 set out for it. The route keeps the
  board's Flow tab under it, as ticket 401 does for the Idea sheet.
- The New Workspace Dialog has no address (Storyboard 14), so it became the route module's first
  step with none: an entry at the same address with a mark. Create puts the new board in that
  entry, so Back from the board comes Home with the Dialog shut, which was the case before only
  because the Dialog added no entry.

**Went badly**

- The first Create test picked `projects` then `alpha`, but the picker opens beside the
  Workspace there is, already inside projects, and alpha was that Workspace. The test now makes
  a second folder before Home loads.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations. Judgement call left: deleting a Workspace from its settings
  still goes Home forward, so Back from Home reaches the deleted board's address, which the app
  sends Home again; that was so before for the board alone, and isn't this ticket's.
- Spec: every acceptance line is covered; Escape closes both through the same path as Close.
  Swipe down is #404's.

**UX drift:** none; Storyboards 14 and 15 now read as built for Back, and their #173 gap rows go.

**Way through:** no tap added. Back on the phone closes the sheet or the Dialog rather than
leaving the board or Home.

**Did the docs drift?** The guide's Configure page says Workspace settings has an address, and
First day says Back closes the New Workspace sheet. The branch and worktree go with the merge.

**Change**

- A test that picks folders reads where the picker opens (beside the newest Workspace) before
  choosing the path.

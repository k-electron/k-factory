# Retro: issue 552, the capture's typed Idea was gone after picking a Workspace (this PR)

**Went well**

- The sighting left the page as it stood: Select on beta, the field empty, Add Idea off. A test
  that lands the pick and the first letters in one task, before the pick has drawn, showed the
  same page in Chromium every time, so the cause was clear without a local WebKit.
- The cause was the app's: the field wrote each letter to the Workspace it had drawn with, so a
  letter typed before the pick drew was kept for the Workspace just left, out of the field. The
  field now writes to the Workspace picked last, which the pick sets as it lands.

**Went badly**

- The capture promised its words were never lost, and its tests only ever typed after the pick
  had drawn.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the pick and the field read one ref, so the draft carried on a pick and the letters
  typed after it go to the same Workspace.
- Spec: the issue asked whether the words were lost or the fill raced the switch. They were lost
  by the app, and are kept now.

**Findings that affect real use:** this one. A thumb going straight from the Workspace list back
to the keyboard on a slow phone could lose its first letters to the Workspace it left.

**Did the UX drift?** No.

**Did the docs drift?** The guide's capture step now says letters typed as the pick lands go with
it. The branch and worktree go with the merge.

**Change**

- None.

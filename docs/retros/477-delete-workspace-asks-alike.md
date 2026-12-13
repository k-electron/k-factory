# Retro: issue 477, Delete Workspace asks as Delete Idea does (this PR)

A ticket of #183, grilled with #182 in `docs/grills/2026-12-13-colour-and-components.md`
(question 10).

**Went well**

- Delete Idea already read as §3.4 says, so the ticket was three words and a variant in one
  file, and the test could hold the two dialogs to each other rather than to a list of strings:
  the same opening variant and colour, a title naming the thing in curly quotes, a destructive
  `Delete …` and `Keep it`.
- The Workspace settings sheet is #404's to move to the Drawer; the change stays inside the
  delete's AlertDialog, away from the sheet's own lines, so the two branches merge cleanly.

**Went badly**

- The first cut of the test looked for another outline Button in each sheet to compare danger
  text against; Workspace settings has none. The sheet's own text colour is the plainer baseline.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: nothing hard. Judgement calls kept: the two delete dialogs are the same shape in two
  files (Duplicated Code); one shared component would rewrite the sheet's body, which #404 is
  moving, so it waits. Delete Workspace's confirm is a plain `AlertDialogAction` where Delete
  Idea's is a `HostDialogAction`; every Host action's dialog action is #480's (busy and waiting),
  so it changes there.
- Spec: every criterion met. The consequence's "folder on your Mac" became "on the Host" as the
  ticket asks; Storyboard 15 had listed that gap under #184, which keeps the rest of its words.

**UX drift:** none left on this dialog.

**Way through:** no tap budget moves; Storyboard 15's steps 2 and 3 as built now match as
designed for the delete, and its two gap rows close.

**Did the docs drift?** Storyboard 15 changes here. The guide's Configure page doesn't name the
dialog's words, so it stays. No screenshot shows Workspace settings. The branch and worktree go
with the merge.

**Change**

- When a test compares a colour against "plain", take the container's own colour, not a sibling
  control that may not exist.

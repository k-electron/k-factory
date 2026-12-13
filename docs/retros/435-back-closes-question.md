# Retro: issue 435, the phone's Back closes a question over a sheet, not the sheet (this PR)

**Went well**

- Ticket 402 had already made the route module's step with no address (`useStepHere`) for New
  Workspace, so each AlertDialog over a sheet (Finish, Delete Workspace, Remove Stage, Delete
  Idea) became a controlled dialog opened and closed through it, a few lines each.
- The one thing the step lacked was a way for a dialog's own action to leave its entry and then
  land somewhere else, as Remove Stage closes its editor and Delete Workspace goes Home. `leave`
  goes back past the entry and runs what follows once that Back has landed, so neither action
  leaves a closed question in history.

**Went badly**

- Under the load of five specs at once, Storyboard 9's walk measured one frame at 103 ms; alone
  it passed. Nothing in the change touches its motion.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations. Judgement calls kept: the three-line `onOpenChange` (show, or
  close and clear the action's failure) repeats in three components, each clearing its own
  action; and `leave`'s follow-up runs on the next popstate, which a navigation by the app
  between the action and its Back would take early. That race matters where a delete makes the
  app move by itself, which is Delete Workspace's, so it goes with ticket 436, which reworks that
  landing.
- Spec: every acceptance line has its phone e2e but the last, Add decision, which waits on #255;
  Storyboard 8's #255 row now says its Dialog closes on Back the same way. Delete Idea's
  question is not named in the criteria but is an AlertDialog over a sheet, which the As designed
  covers, so it takes the same step. The Design page's Dialog and AlertDialog specimens add no
  entry; they show the components, over a page the Owner reads, and stay as they are.

**UX drift:** none. Design language 3.1 already said it; the code now does, for every question
over a sheet.

**Way through:** no tap added. Back on a phone undoes the question, as its Cancel does, rather
than the sheet under it.

**Did the docs drift?** Storyboards 8, 9, 15 and 16 say so in their way back and drop their
#435 rows; the guide's Finish and Configure pages say Back closes the question. The branch and
worktree go with the merge.

**Change**

- When a pattern lands for one control (ticket 402's step), sweep the controls of the same kind
  in the same PR, or file the sweep then, so the rule and the build don't part for weeks.

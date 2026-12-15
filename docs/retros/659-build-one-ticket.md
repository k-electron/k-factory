# Retro: ticket 659, build one Ticket on its own in a fresh Session (this PR)

**Went well**

- Sized as a short grill, then the smallest build: one optional field on the open request, one
  column on a Session, one Button on a Ticket's row. Opening goes through `Sessions.start` as
  every Session does, so the worktree, the Launch options and the typed, unsent Prompt come for
  free.
- Which Stage builds a Ticket is one shared rule, `buildStage` in `pipeline.ts`: the server
  refuses with it and the sheet hides Build with it, so they can't disagree.

**Went badly**

- The first web draft imported the Build Stage's name from a server module; the web can't, so
  the rule moved into `src/shared/pipeline.ts` before the Green commit.
- `check:all` found two things the focused runs didn't: the upgrade test's Sessions lacked the
  new `ticket`, and the walk compared its tap target with a bare 44 rather than `TAP_TARGET`.
- The docs screenshot showed what the focused runs didn't: a worded Build keeps room for "Waits
  for the Host" and pushed the title onto two lines. Build is now an icon, its target spilling
  over the row as the number's does.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: none from the smell baseline. Build reuses `useAction`, `HostButton` and
  `openWithPromptTyped`, as Start Session does; the row keeps its 44 px touch target.
- Spec: each criterion holds. A locked or closed Ticket has no Build; the Idea doesn't move;
  the Prompt is `/implement #N`, unsent; the Session's row names the Ticket; Storyboard 8, the
  guide (Steer and Review) and the glossary say it.

**Findings that affect real use:** none to file.

**Did the UX drift?** No: one outline icon Button on rows that already had an action, under
Storyboard 8's Progress; the rows keep their height.

**Did the docs drift?** The guide, the glossary and Storyboard 8 now say it. The branch and
worktree go with the merge.

**Change**

- None.

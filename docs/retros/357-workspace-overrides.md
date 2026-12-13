# Retro: ticket 357, Workspace settings lists only its Overrides (this PR)

A feature ticket on Storyboard 15, step 2, grilled in `docs/grills/2026-12-13-workspace-overrides.md`.

**Went well**

- The rows come and go through the board's own glide (`useGlide`), so a picked Stage's row fades
  in and a cleared one fades out with the rows below sliding, with no new motion code.
- Stacking the Launch options on a phone in the shared fields fixed Storyboard 16's Stage editor
  too, closing a Gaps row that no ticket owned.

**Went badly**

- This branch ported its own Base UI Combobox, with its own way of drawing the list inside the
  sheet, while ticket 438 brought in the same component on another track. Merging main found two
  copies; the branch dropped its own and took 438's, its sheet layer and its Escape guard, and
  kept only the sheet's use of it. Time went on a part that another track owned.
- A Combobox's trigger has no name from its content, so the first tests found no
  `Override a Stage`; the trigger now carries its name.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. The trigger is Base UI's own Trigger rendered as a HostButton rather
  than the shared Select-like trigger, said in a comment; a picked row lives in the sheet's state
  until a value is picked, so the Host never holds an empty Override.
- Spec: the five criteria hold. The ticket's blocker #183 is still open; Delete Workspace is
  untouched here and already asks as Delete Idea does.

**UX drift:** none; step 2 matches its Storyboard, and the outside review's points are answered
in the grill (stacked Selects done; Effort stays a Select at six levels).

**Way through:** Storyboard 15's step 2 is as designed apart from #191 and #356.

**Did the docs drift?** The guide's Configure, Storyboards 15 and 16 and the design language's
2.3 and choice rules changed in this PR. The branch and worktree go with the merge.

**Change**

- Before porting a shadcn component, search open pull requests and the other tracks' tickets for
  it: a component one ticket needs is often another's too.

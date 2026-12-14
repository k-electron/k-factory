# Retro: ticket 260, Home's one loud control is opening a Workspace (this PR)

**Went well**

- The ticket's comments had moved the button three times (TopBar Add, then under the cards, then
  the TopBar again in another grill's note). Storyboard 14 records the last settled call, from
  #369's grill: Home's TopBar Add is Add Idea, and New Workspace is an outline Button under the
  cards. That is what this builds.
- One new phone spec holds the ticket's checks: with Workspaces, one control adds a Workspace,
  it reads New Workspace, sits under the last card in the outline style at 44 px, opens its
  Dialog, and Home has no default Button; the first run has exactly one, the Empty's default.

**Went badly**

- Storyboard 14's walk caught a layout shift of 0.02 on Create: the new Workspace's card lands
  on Home under the Dialog before the board takes over, and now pushes New Workspace down. The
  cards and New Workspace glide (FLIP) as the board's chips do, held during the first draw, so
  nothing jumps.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: see the PR's Review section.
- Spec: the acceptance line "the TopBar's New Workspace is in the first screen with six
  Workspaces" was withdrawn by #369's grill; the walk checks New Workspace is in the first screen
  with two, and Storyboard 14 names the cost from about four on a phone.

**UX drift:** none beyond the settled call.

**Way through:** Storyboard 14's first step moves on by New Workspace under the cards, and Home
has no default Button in the walks of Storyboards 10, 14, 15, 16, 17, 18 and 20.

**Did the docs drift?** Storyboards 1, 3, 10, 14, 18 and 20 drew the TopBar's `+ Workspace` as
built; Storyboard 18's design still had New Workspace as the TopBar's Add. All now say under the
cards. The guide's first day and Check pages say where it sits.

**Change**

- When a ticket's comments disagree, read the Storyboard it names for the settled call before
  the comments, newest first.

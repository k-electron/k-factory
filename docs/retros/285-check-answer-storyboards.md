# Retro: ticket 285, the Storyboards for Check and Answer (this PR)

**Went well**

- Walking the as-built app on a 390 px phone before designing anything found what reading the
  code would have missed: the Idea sheet is 495 px wide at 390 px, so a Waiting Session's Open
  terminal sits off its right edge (#341), and answering a Waiting Session from Home takes 7 taps
  and two scrolls.
- Designing from each Intent rather than from the component on screen gave one answer per Intent
  that the current screens don't have: a Needs-you list on Home, an Answer card in the Reading
  view (#352), the Session page's Up to its Idea's sheet, and the sheet's default following the
  Session's state.

**Went badly**

- Three designs leaned on one fact the app doesn't know: whether Claude Code is working or has
  handed the turn back. It became its own ticket (#354) late, after the Storyboards had assumed
  it; it should have been found while walking, when the Live light travelled over an idle Session.

**UX drift:** the as-built screens drifted from the decision guide in the ways the gaps list (two
default Buttons on the Idea sheet, an icon-only view switch in a corner, Home's one filled control
for its rarest job). No principle was missing; the Answer card is a new pattern that #352 grills
and records.

**Way-through drift:** none added by this PR; the Storyboards record the budgets the walk (#289)
will hold: Answer from Home 7 taps as built, 2 as designed.

**What the outside review caught:** a move whose shared element disagreed with its thread line, a
row raised for importance, a rule cited from the wrong place, a way back that held on only one
path, and a second default Button on Home from the notification offer. It ran as a separate pass
in the same session, not a fresh-context sub-agent, and says so on the PR.

**Did the docs drift?** No: Storyboards change nothing the Owner sees. The branch and worktree go
with the merge.

**Change**

- When a walk shows a mark saying something the app can't know (a light travelling over an idle
  Session), file the missing fact as a ticket before designing on top of it.

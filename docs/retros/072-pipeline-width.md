# Retro: ticket 72, drag the Pipeline's width beside the terminal, kept per Device (this PR)

**Went well**

- The Storyboard went first: Storyboard 2's wide-screen branch now designs the divider, and its
  gap names this ticket; the design language gained the row for sizing two places side by side
  (shadcn's Resizable, not a Slider or a setting) and says how a divider behaves (3.6).
- The panel group is rendered on a phone too, with the terminal alone in it, so the rule from
  ticket 189 still holds: the terminal is never remounted when the Pipeline appears, and the
  test that measures layout shift on a slow Move still reads under 0.001.
- The width is a Device value like the Session view, so it outlives a reload, never reaches the
  Host, and a damaged or too narrow stored value is ignored.

**Went badly**

- The first floor was 240 px, picked without looking. Recording the demo showed the chip
  beside the Stops breaking "Dark mode" into "Da rk mo de" at that width; the tests measured the
  Pipeline's width but not what it held. The floor is now the width the Pipeline was designed
  at, 320 px, and the test checks at the floor that an Idea's name breaks only between words
  (Red, then Green). The demo is the step that caught it: a picture of the extreme, not only of
  the default.
- The library's double-click resets a panel to its `defaultSize`, which here is the width read
  at mount, not 320 px, so a double-click would have looked like it did nothing. It is turned
  off, and the guide doesn't promise it.
- react-resizable-panels' newest release was two days old, under the repo's three-day
  `minimumReleaseAge`, so 4.27.2 is pinned.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the shadcn component is the stock v4 one; a tablet held wide is touched, so the
  divider's hit area takes the 44 px target on a coarse pointer (design language 1.4). Kept: no
  unit test of the Device value's reader, since the e2e reloads through it and it follows the
  shape of the other Device values.
- Spec: dragging changes the width and the terminal's columns (read from tmux) follow; a reload
  keeps it; the Playwright spec runs on the desktop project. Beyond the ticket, from the
  Storyboard: the arrow keys, the 320 px floor and the half-screen ceiling, and a wider window
  keeping the Pipeline's pixels.

**Did the UX drift?** No: the control came from the Storyboard's step and the design
language's new row, not from what was on screen.

**Did the way through drift?** No: no step or tap was added to Storyboard 2; the divider is an
option beside the Session, not a step.

**Did the docs drift?** The guide's Terminal view section says how to size the Pipeline.

The worktree and branch are cleared up with the merge.

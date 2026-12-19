# Retro: a next step lands on its row (ticket 852)

## What happened

Home's Working tile said "Your turn on 1" and opened nothing: the Owner had to find which row
that was. A direct ticket, built in ticket 851's PR after its grill settled the tiles.

## Change

While any running Session is the Owner's turn, the Working tile is a `ButtonCard` whose line is
its trigger. A tap calls `landOn` (`motion.ts`) with the first Needs you row whose Session is
the Owner's turn, else the card of the first Workspace holding one (`turnRow` in
`HomePage.tsx`; the rows and cards carry ids). `landOn` moves the row's own scroller only as
far as shows the row whole, its top at the `land` class's 12 px scroll margin under the TopBar,
gliding, or at once under reduced motion; then the row plays the one highlight, `land`, a layer
behind its content in the Attention tint fading in at `reveal`, holding and fading out, by
opacity only; its first control takes the focus. No address, no history entry, no scroll
library.

## Notes

- Net lines in `web/src`: +99 (108 added, 9 removed): `landOn` 30 with its comment, the `land`
  class and keyframes 25, `turnRow` and the ids 25, the tile's trigger 15.
- Where the ticket said to start: Home's tiles (the Working line) and Needs you (its rows are
  where it lands). The Workspace card's "1 Waiting" line was left: it sits inside a card whose
  whole area opens the board, and a second target there breaks 2.4's one control. The Idea
  sheet has no line that points to a ticket's next step, so nothing there links yet.
- WebKit: `scrollIntoView` on an iPhone can scroll the page's own viewport and take the TopBar
  with it, so `landOn` scrolls the scroller itself, reading the row's `scroll-margin-top`. A
  `scrollend` event would time the highlight to the arrival, but Safari lacks it; the highlight
  holds long enough (three `reveal`s) to be seen as the glide ends.
- The new spec, `e2e/next-step-lands-phone.spec.ts`, taps the line with a Waiting Session (lands
  on its Needs you row, Answer focused, address unchanged) and with only a Your-turn Session on a
  short screen (lands on the card, whole and 8 px or more under the TopBar; under reduced motion
  at once, the highlight an opacity fade longer than 0 ms).
- UX drift: 3.1 gains the landing rule; Working is now pressable while it's the Owner's turn.
  Way through: Storyboard 1 gains one tap. Docs drift: design language 3.1 and 3.8, ADR 0070,
  Storyboard 1 and the guide's Check page. The Design page shows no landing: it is a moment, not
  a look.
- Pictures (left for ticket 865's one pass): none change from this ticket beyond 851's; the
  highlight shows only after a tap.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Taken into ADR 0070's line for ticket 852: a line pointing to the next thing to do lands on its
row by its scroller and scroll margin, with one opacity highlight, `land`, and no scroll library.

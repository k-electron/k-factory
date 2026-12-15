# Retro: ticket 351, shadows and shades on Home, the board, the Idea sheet and the Session page (this PR)

**Went well**

- Most of the levels were already there from #283 and #399 (the sheet, the Dialogs and Home's
  cards), so the grill's first job was to measure what was missing. The change came down to six
  class lists: the lift on the cards, the chips' resting shadow and lift, and four bands.
- The one spec that names every shadowed element on each screen ("nothing else casts a shadow")
  is the check the ticket asked for, and it would catch a stray shadcn shadow coming back.

**Went badly**

- My first shadow comparison failed in every case: Tailwind's computed `box-shadow` carries
  transparent ring layers, so the token's value never matched as a string. The helper drops
  them now.
- The spec named the chip by its `data-slot`, `button`, before its glide name, and looked for the
  terminal's Typing keys row, which shows only above the on-screen keyboard. Both were the
  test's faults; it now names the chip first and checks the Extra keys row.
- The Idea sheet's flair test measured its wash against the sheet's face; with the header on the
  band, the probe measures it against the band.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: no new component or helper, only class lists on the existing ones and the shared
  `.elevation-lift`. The chip's lift is turned off while it is dragged, so a held chip doesn't
  run two levels at once.
- Spec: each acceptance criterion has its test: the phone spec in both Appearances, the contrast
  test with `shade-band`, the lift spec on a desktop (no animated box-shadow, no shift), and the
  Storyboard walks still pass. Two calls depart from the ticket's words and are in the grill: the
  queue keeps Storyboard 10's `shade-inset` well rather than a band, and the Needs-you rows don't
  lift.

**Findings that affect real use:** #624, two text colours on the raised face in dark below
4.5:1, found while checking contrast on the new grounds.

**Did the UX drift?** No. Height still never marks status, nothing inside the sheet stands
higher than the sheet, and the Reading view and the terminal take no ground.

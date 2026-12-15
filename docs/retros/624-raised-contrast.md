# Retro: ticket 624, danger and grey words on a raised face in dark (this PR)

**Went well**

- Finding where each failing pair really occurs settled the fix. Danger words do sit on the raised
  face (a failed action's words in a sheet, Delete in a More menu). Grey words over a wash sat on
  it in one place only: Recover's header, the one sheet header #351 hadn't put on a band.
- Primer's red 3 was already in the theme as the terminal's ansi red, so the new danger value is
  Primer's own and reads 5.90:1 on the raised face. It also lifts a focused Delete in a menu, red
  words over a red tint, from 3.80:1 to 5.06:1.
- The contrast test now holds the raised face as a text surface, and a wash's grounds as every
  text surface but that one, so the rule can't drift back.

**Went badly**

- The wash check had to split from the text check. Only the e2e can see that no wash is drawn on
  the raised face, so the Recover test now reads its header's ground.
- Storyboard 12 still listed #283's shadow as a gap, long after it was built. Its step 1 notice
  differs from the design too, and no ticket names that.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: one token, one class and two tests. No new helper.
- Spec: each pair the ticket lists now passes, and `--shade-raised` is among the test's text
  surfaces, as the ticket asks.

**Findings that affect real use:** none to file. Step 1's notice in Storyboard 12 is a design
difference, noted in its Gaps for the Owner to rank.

**Did the UX drift?** No. Danger stays red and reads as failure; it is only lighter in dark.

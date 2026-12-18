# Retro: a segmented tick variant of the Meter (ticket 838)

## What happened

Context fill sat inline in rows (the Idea sheet's Session row, History, the line under a Route
that continues the Session, the start field) as a 40 px bar 6 px tall. At text size on a phone
that bar was too thin to read at a glance. The grill (`docs/grills/2026-12-18-meter-ticks.md`)
ran with an agent standing in for the Owner; nothing in it was monumental.

## Change

The Meter takes `variant="ticks"`: the same element, value, name and words, drawn as seven
ticks in the 40 px the bar had, at one per 6 px. A lit tick is 3 px by 12 px with rounded ends
in the level's colour; an unlit one is a 3 px dot in the track's colour, so the lit part reads
as a quantity. A tick lights once its share has begun (`litTicks` in `meters.ts`), so any
reading shows and an empty row means no reading. Ticks carry no line marks, brightening or
glow. No meter animates its fill: the ticks have no transition and the bar's fill lost its
scale and colour transition, so both change with the number beside them; the TopBar's glow on
a rising crossing stays. `ContextFill` uses the ticks everywhere it is drawn; the TopBar, the
popovers, Settings and the Update keep the bar. The Design page's Meter example shows ticks
beside each bar.

## Notes

- One prop, no new file and no new CSS, but net lines in `web/src` went up by 56 (+81, -25),
  not the grill's 18: 51 in the first build, where the bar's lines and fill moved into a
  fragment under the ticks' branch and were re-indented and the comment says what the ticks
  leave out, and 5 more in the amendment (+21, -16), mostly the comments on the slot the tick
  count comes from and on why no meter animates. The deletions that offset it belong to 831 and
  837.
- Amended the same day, after a check of the reference's real styles rather than its pictures
  (the grill's "Amended" section): 3 px ticks, unlit dots, no fill motion, and seven ticks from
  the bar's 40 px slot instead of ten, so no row grows. Ten 2 px ticks had been sized from a
  picture; the real styles were the better source and are the one to read first next time.
- No fill motion settles this retro's earlier open note: the bar's fill scaled under reduced
  motion, where rule 8 asks for a fade. Nothing moves now, and the three reading specs that set
  the bar's fill aside as motion no longer do.
- The e2e reads the TopBar's words first, then checks both rows give the same value and words,
  at most 40 px, seven ticks, two lit at 3 by 12 px in the attention colour, five 3 px dots in
  the track's colour, no line marks and no transition. Reading
  the TopBar's attribute without waiting raced the status line once; it now waits for it.
- The grill named design language 1.5 for the meter bullet; it is in 3.12. Storyboard 05 draws
  the same rows as 02 and 06, so it was updated too. Both are noted in the grill's Plan.
- UX drift: none; the choice of ticks or bar follows where the meter sits (inline at text size,
  or with room of its own), which 2.2 now says. Way through: unchanged. Docs drift: 2.2, 3.2 and
  3.12, Storyboards 02, 05 and 06, the guide's Watch the meters and the Idea sheet's pictures
  were updated here. The amendment retook all sixteen that show the ticks, phone and desktop
  (`idea-sheet`, `sheet`, `tickets`, `build-ticket`, `history`, `on-github`, `routes`,
  `carried-on-by-itself`); `idea-start` shows no running Session, so it stayed.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Taken into ADR 0070's line for ticket 838: inline in a row at text size a meter draws as seven
3 px ticks in the bar's 40 px, the unlit ones dots, with the same `meter` value and words; a
meter with room of its own keeps the bar; no meter animates its fill.

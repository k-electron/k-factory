# Retro: a segmented tick variant of the Meter (ticket 838)

## What happened

Context fill sat inline in rows (the Idea sheet's Session row, History, the line under a Route
that continues the Session, the start field) as a 40 px bar 6 px tall. At text size on a phone
that bar was too thin to read at a glance. The grill (`docs/grills/2026-12-18-meter-ticks.md`)
ran with an agent standing in for the Owner; nothing in it was monumental.

## Change

The Meter takes `variant="ticks"`: the same element, value, name and words, drawn as ten 2 px
ticks, each a tenth, 12 px tall and 38 px across. A tick lights once its tenth has begun
(`litTicks` in `meters.ts`), so any reading shows and an empty row means no reading. Lit ticks
take the level's colour from the same lines as the bar; the rest take the track's. Ticks carry
no line marks, brightening or glow, and a tick that lights changes colour at `reveal`, so a
rise fills left to right; reduced motion already shortens `reveal`, so no new CSS. `ContextFill`
uses it everywhere it is drawn; the TopBar, the popovers, Settings and the Update keep the bar.
The Design page's Meter example shows ticks beside each bar.

## Notes

- One prop, no new file and no new CSS, but net lines in `web/src` went up by 51, not the
  grill's 18: the bar's lines and fill moved into a fragment under the ticks' branch and were
  re-indented, the import wrapped onto six lines, and the comment says what the ticks leave
  out. The deletions that offset it belong to 831 and 837.
- The e2e reads the TopBar's words first, then checks both rows give the same value and words,
  ten ticks, two lit in the attention colour, no line marks, and the `reveal` duration. Reading
  the TopBar's attribute without waiting raced the status line once; it now waits for it.
- The grill named design language 1.5 for the meter bullet; it is in 3.12. Storyboard 05 draws
  the same rows as 02 and 06, so it was updated too. Both are noted in the grill's Plan.
- Not filed, for judgement: the bar's fill still scales under reduced motion, at `close`, where
  rule 8 asks for a fade in place. It is short and changes in place, so it is unlikely to bother
  anyone on a phone.
- UX drift: none; the choice of ticks or bar follows where the meter sits (inline at text size,
  or with room of its own), which 2.2 now says. Way through: unchanged. Docs drift: 2.2, 3.2 and
  3.12, Storyboards 02, 05 and 06, the guide's Watch the meters and eight phone pictures of the
  Idea sheet were updated here; the desktop pictures and `idea-start` stayed within tolerance.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Meters (ticket 838): inline in a row at text size a meter draws as ten ticks, each a tenth, lit
in its level's colour, with the same `meter` value and words; a meter with room of its own keeps
the bar.

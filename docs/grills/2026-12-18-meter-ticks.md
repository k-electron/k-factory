# Grill: a segmented tick variant of the Meter (ticket 838)

18 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket and its parent #828, PRINCIPLES.md (9 and 11),
AGENTS.md, design language 1.5, 1.6, 2.2 and 3.2, ADRs 0029, 0039 and 0046, the ticket 831
branch (the Meter as the one bar) and ADR 0070 on the ticket 832 branch, `Meter.tsx`,
`ContextMeter.tsx`, `PlanMeter.tsx`, every place a Meter is drawn, the motion tokens in
`index.css` and `motion.ts`, `test/meter-levels.test.ts` and the meter e2e specs. The calls the
agent made are marked **(call)**. Nothing here is monumental.

## The Owner's asks, summarized

Keep the codebase tight and minimal: reuse the `ui/` pieces, delete rather than wrap, and bring
net lines down. This is a variant of the Meter, not a new component, and it should not be
over-engineered. Mobile web comes first. Every movement is smooth and respects reduced motion.
The ticket: ticks that fill left to right in the threshold colours (context 15% and 25%, usage
75% and 90%), readable at a glance on a phone and small enough for a row's trailing slot,
filling on the `reveal` token, with the same `meter` role and text value as the bar.

## What is there today

- `Meter` is a 6 px rounded track with a fill scaled by `scaleX` at `open`. Its two lines are
  2 px marks under the fill, and the fill brightens towards its tip. Once 831 lands, `lines` is
  optional: with lines it is `role="meter"` with levels, and without them it is
  `role="progressbar"` in `primary`, and `ui/progress.tsx` is gone.
- `MeterPopover` (TopBars; `w-8`, `sr-only` when compact) glows once as a reading crosses a
  line. The detail popovers and Settings draw full-width bars.
- `ContextFill` draws a `w-10` bar inline with the gauge icon and "16% · Filling up". It appears
  in the Idea sheet's Session row, the newest History row, the "Continues the running Session"
  note under a Route and the start-a-Session field.

## Questions and answers

1. **Where do ticks replace the bar?** **(call)** Ticks go wherever a meter sits inline at
   text size in a row or a note, which means every `ContextFill`: the Session row, History,
   the Route's note and the start field. A 40 px bar there is too thin to read on a phone.
   Ticks are 12 px tall and read as a count.
2. **Where does the bar stay?** **(call)** The bar stays wherever a meter has room of its own:
   - the TopBar's `MeterPopover`, where the line marks, tip brightening and the glow on a
     crossing are proven at 3:1 in WebKit (tickets 245 and 510);
   - the popover details and Settings, which are full width and have the words under them;
   - the Update's progress, which has no lines.

   Ticks there were considered: they lose the next line's mark, which is the TopBar's job.
3. **New component or variant?** It is a variant: `variant?: "bar" | "ticks"` on `Meter`,
   defaulting to `"bar"`. The element, its props, `levelOf`, `LEVEL_FILL` and the labels are
   shared, and the variant only changes what draws inside the element. It is meant to be used
   with lines. Without lines it would draw `primary`, and nothing uses that.
4. **How many ticks?** **(call)** Ten, each a tenth. Each tick is 2 px wide (`w-0.5`, whole
   device pixels as in ticket 510) and 12 px tall (`h-3`), with 2 px gaps, so the row is 38 px.
   It fits where the 40 px bar was and keeps to a text-xs line, so the row doesn't grow (1.6,
   rule 3). Five would leave context, which mostly reads under 40%, two ticks to move in. Twenty would be 78 px,
   which is too wide for a trailing slot.
5. **How many light?** **(call)** `ceil(value / 10)`, clamped 0 to 10, with 0 lit before a
   reading. A tick lights once its tenth has begun, so any reading shows and an empty row means
   no reading. 16% lights 2 and 25% lights 3. The number beside them stays exact.
6. **How do the thresholds map?** **(call)** They map the way the bar's fill does. Every lit
   tick takes the level's colour from `levelOf`: neutral (`muted-foreground`), attention or
   danger. Unlit ticks take the track colour (`muted-foreground/20`). Ticks are not coloured by
   zone: with context lines at 15% and 25%, zone colours would turn eight ticks red. Line marks
   are left off the ticks, since 15% falls mid-tick. The colour and the words that show from
   the first line carry the level, as on the chip. Ticks get no tip brightening (a 2 px gradient
   shows nothing) and no glow (rows don't glow; only the TopBar does).
7. **What does a screen reader get?** The same element as the bar: `role="meter"`,
   `aria-valuenow` set to the exact value (never the tick count), and the same `aria-label` and
   `aria-valuetext` ("16% of the context window, filling up", "No reading yet"). The ticks are
   `aria-hidden` and carry `data-slot="meter-tick"`, plus `data-lit` when lit. `data-level`
   stays on the element. The number beside the ticks still shows, so neither colour nor ticks
   carry the value alone.
8. **How does it move?** **(call)** A lit tick changes colour with `transition-colors` at
   `reveal` (`duration-(--motion-reveal-duration) ease-(--motion-reveal-easing)`). Rule 1 allows
   a colour change on state. Only newly lit ticks change, so a rise fills left to right. A
   change of level recolours the lit ticks together. There is no per-tick delay, because a
   timing written in a script fails the 829 scan, and no entrance of its own, because it rides
   its row's rise (rule 11). Nothing moves, so reduced motion needs no new CSS: `index.css`
   already shortens `reveal` to `close`, and that makes it a short colour fade (rules 8 and 14).
9. **What about the overlaps?** #837's row recipe owns the trailing slot, and this ticket owns
   only the meter that sits in it. #836 owns how the number beside it looks (it is already
   `tabular-nums`). #839 picks a meter for any stat tile by the rule in 1 and 2: inline at text
   size gets ticks, and room of its own gets the bar. #840 has no overlap.

## Plan

- **Files:**
  - `web/src/meters.ts`: `METER_TICKS = 10` and `litTicks(value)`; `Meter.tsx`: the `variant`
    prop, ticks drawn as `flex h-3 w-fit gap-0.5` with no track or lines and ten spans.
  - `ContextMeter.tsx`: `ContextFill` takes `variant="ticks"`, drops `w-10`;
    `DesignComponents.tsx`: the Meter example shows ticks beside each bar at the same values.
- **Red first:**
  - `test/meter-levels.test.ts`, new "a tick meter (ticket 838)": `litTicks(null)` is 0,
    `litTicks(0)` is 0, `(1)` is 1, `(16)` is 2, `(25)` is 3, `(100)` is 10 and `(120)` is 10.
  - `e2e/context-meter-phone.spec.ts`, beside the History and Route test: that meter is still
    `role="meter"` "Context fill", `aria-valuenow` 16 with the TopBar's `aria-valuetext`; it
    draws 10 `meter-tick`, 2 `[data-lit]` in `--status-attention`, no `meter-line`, and a
    tick's `transitionDuration` is the `reveal` token.
- **GLOSSARY:** no change (the Meter is a design-language component, not a domain term).
- **ADR:** add one line to ADR 0070 (on the 832 branch; add it there if 0070 has merged by
  then), under "Meters (ticket 838)": ticks inline in rows, the bar where a meter has its own
  room, ten tenths, lit ticks in the level's colour, the same `meter` value. No new ADR.
- **Docs:**
  - Design language: 2.2's Meter row gets `variant="ticks"` for a meter inline in a row; 3.2's
    context fill row says "ticks in its row"; 3.12's meter bullet says ticks carry no line marks,
    brightening or glow. The specimen.
  - Storyboards 02 and 06: "a context meter" beside "Continues the running Session" becomes
    context fill's ticks.
  - `docs/guide/check.md`, Watch the meters: one line on context fill's ten ticks in a row.
    Guide pictures: regenerate `sheet-*` and `idea-start-*` (`pnpm docs:screenshots`);
    `meters-*` stay, since the TopBar keeps the bar.
- **As built (deviations):**
  - The meter bullet is in 3.12 (Decoration), not 1.5; it is corrected above.
  - Storyboard 05 draws the same "Continues the running Session" line and Session row, so it
    takes the ticks too, beside 02 and 06.
  - The guide pictures that changed are the phone pictures of the Idea sheet's scenes
    (`idea-sheet`, `sheet`, `tickets`, `build-ticket`, `history`, `on-github`, `routes`,
    `carried-on-by-itself`). `idea-start` and every desktop picture stayed within their
    tolerance, so they were not made again.
  - ADR 0070 isn't on this branch, so its line is in the retro, under "For ADR 0070", for the
    832 branch to take.
- **Net lines:** about +18 in `web/src` (Meter +12, meters +4, specimen +3, ContextFill -1) and
  about +20 in tests. Docs are edited mostly in place.

## Flags for the coordinator

- **Net lines do not go down.** A variant is a pure addition. This plan is the smallest
  version: one prop, no CSS, no mask, no new file. The offset comes from the deletions in 831
  (about -34) and 837, not from this ticket. Say so in the PR's Calls.
- **Order:** builds on 831 (optional `lines`) and ADR 0070 from 832; rebase after both.
- **Noticed, not in scope:** the bar's fill still scales under reduced motion (at `close`),
  where rule 8 asks for a cross-fade; for the retro to judge.

## Amended: checked against the reference's real styles (18 Dec)

A check of the reference's real styles, rather than its look in pictures, changed the ticket.
The answers below are again the agent's, standing in for the Owner; nothing here is monumental.
They replace answers 4, 6 and 8 above where they differ.

1. **How wide is a tick?** 3 px (`w-0.75`), 12 px tall as before (`h-3`), with rounded ends
   (`rounded-full`) and a 3 px gap (`gap-0.75`). At 3 px a tick still covers whole device
   pixels at 1x, 2x and 3x, which ticket 510 asked of the 2 px marks.
2. **What does an unlit position show?** A 3 px dot (`h-0.75`) in the track's colour
   (`muted-foreground/20`), centred on the tick's line (`items-center`), not a faint full-height
   tick. Lit ticks then stand above a row of dots, so the lit part reads as a quantity rather
   than as a lighter stretch of the same marks.
3. **Does a meter animate its fill?** **(call)** No, neither draw. The ticks lose their colour
   transition at `reveal`, and the bar's fill loses its scale and colour transition at `open`.
   The reference doesn't animate meters, and a meter's number beside it already changes at once
   (ADR 0039), so a fill that slides after it shows two values for a moment. Stopping the bar
   too keeps one meter with one behaviour, and it settles the retro's open note that the bar's
   fill still scaled under reduced motion, where rule 8 asks for a fade: nothing moves now. The
   TopBar's glow as a reading rises past a line stays. It is the Owner's chosen decoration, it
   marks the one moment a meter asks something of the Owner, and it is a fade of a glow layer,
   not motion of the fill. The reading specs that set the bar's fill aside as motion no longer
   need to.
4. **How many ticks?** **(call)** A fixed count derived from the slot's width, not measured at
   run time: k-factory's inline slots are fixed, so a ResizeObserver would be code for nothing.
   The slot is the 40 px the bar had where `ContextFill` sits. At one tick per 6 px (3 px tick,
   3 px gap) that is seven, 39 px across, so no row grows and nothing beside the ticks moves on a
   phone (design language 2.2 and 3.12). Ten at the new pitch would be 57 px, 17 px more than
   today, in a note that also holds "Compact first" on a phone. Seven are not tenths:
   a tick lights once its seventh has begun, so 16% lights 2, 25% lights 2 and 50% lights 4.
   The exact number still shows beside them, and the colour carries the level, so the ticks only
   need to read as a quantity.

### Plan, as amended

- `meters.ts`: `METER_TICKS = 7`, with the slot and pitch it comes from in its comment.
- `Meter.tsx`: ticks `w-0.75 rounded-full`, lit `h-3` in the level's colour, unlit
  `h-0.75 bg-muted-foreground/20`; the element `items-center gap-0.75`; no transition on the
  ticks or the bar's fill.
- Red first: `litTicks` at 7 (null 0, 0 0, 1 1, 14 1, 16 2, 25 2, 50 4, 100 7, 120 7); in
  `e2e/context-meter-phone.spec.ts`, the rows' meters are at most 40 px with seven ticks, two
  lit at 3 by 12 px in the attention colour, five dots at 3 by 3 px in the track's colour, and
  no transition on any tick or on the TopBar's fill.
- Docs: design language 2.2 and 3.12 (3.2 says only "ticks", which stays true), ADR 0070's
  line, Storyboards 02, 05 and 06, the guide's Watch the meters, the Design page's note, and the
  Idea sheet's phone pictures.

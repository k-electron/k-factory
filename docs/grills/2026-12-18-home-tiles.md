# Grill: numbers say what they mean, with stat tiles on Home (ticket 839)

18 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket and its parent (#828), PRINCIPLES.md, design language
§1.6, §2.1, §3.2, §3.8 and §4, ADRs 0037, 0039 and 0059, Storyboard 1, `HomePage.tsx`,
`Meter.tsx`, `ContextMeter.tsx`, `PlanMeter.tsx`, `meters.ts`, `turn.ts`, `ui/card.tsx`,
`src/shared/api.ts` and `src/server/meters.ts` on `main`. The calls the agent made are marked
**(call)**. Blocked by #836, whose number style (tabular figures, strong value, muted unit or
denominator) the tiles use as it lands.

## The Owner's asks, summarized

Keep the codebase tight and reuse the pieces in `ui/` (a tile is a `Card`); delete a duplicate
rather than wrap it; no new polling; don't over-engineer; phone first; every line on a screen
should help the Owner decide what to do now. The ticket: under a meter or count, one short muted
line says what it means now; Home gets a short row of tiles for the few numbers checked first.

## What is there today

- Home: TopBar (title, the plan meter once read, Settings, Add Idea), then Needs you, then the
  Workspace cards, each with its counts and "Since you last looked".
- The plan meter shows the fuller of the 5h and weekly windows; a tap opens both with their
  resets (ADR 0039). Its only words are the level's, from 75%.
- The state holds one plan reading (`usedPercentage`, `resetsAt` per window, `readAt`,
  `limited`), from the status line (ADR 0037), and each Session's `state`, `turn` and
  `attention` (ADR 0059). It reaches the app on the one event stream; nothing else is fetched.

## Questions and answers

1. **Which numbers earn a tile?** **(call)** Two: **Plan usage** and **Working**. Plan usage is
   the one number that decides whether to start more work; Working says at a glance whether the
   factory is busy or idle. Left out: a Needs-you count (the rows and the page title already say
   it, so a tile would be the duplicate the ticket says to delete); Ideas on the Pipeline or Done
   (each card counts its own, and neither changes what to do now); context fill (per Session, and
   a chip warns from 15%); changes not applied (Needs you's words carry them).
2. **What does the plan tile show?** The fuller window, as the meter does today: "62%" strong,
   "5h" muted (#836's style), the `Meter` under it in its level's colour, and the meaning line.
3. **What does the plan's line say, and when?** **(call)** What the pace so far means, from the
   one reading, no history: the window began at `resetsAt` minus its length, so its pace is
   `usedPercentage` over the time from its start to `readAt`. In order:
   - no window to show: no tile face (question 8);
   - Limited, or under a tenth of a window gone at the reading (too early to judge a pace), or a
     projected limit already past: "Resets at 14:20" (the Limited notice says the rest);
   - a window reaches 100% before it resets at that pace: "5h limit by 16:40 at this pace", the
     one that reaches it first, named even when it isn't the window shown ("Week limit by Fri
     16:40 at this pace"), clock times as `resetWords` writes them (§4);
   - otherwise: "Lasts until it resets at 14:20", the shown window's reset.
     The line takes the place of the level words in the tile (they say less); the accessible name
     keeps both, through `planValueText`. **(call)** The Popover and the Workspace TopBar's meter
     are unchanged: their level words and reset lines already say what they mean there.
4. **Does it need anything new from the server?** No. One reading already holds the window's
   start (its reset less 5 hours or 7 days). `usePlanNow` already redraws at each reset; a
   projected time passing between readings is caught at the next turn's reading.
5. **What does the Working tile show?** **(call)** Working Sessions as the value and running ones
   as the denominator: "3" strong, "of 4" muted, counted with `isWorking` (#836 moved the turn's
   words into `status.ts`). Line:
   "Nothing is running" with none; "All at work" when every running one is Working; else "Your
   turn on 1" (GLOSSARY's Your turn, which covers Waiting and the Bell too). Not tappable: Needs
   you and the cards are where to go.
6. **Where do the tiles sit?** **(call)** Under Needs you, over the cards. Storyboard 1 puts what
   needs the Owner first and its top row holds Home's one default Button; the tiles are the next
   glance. They rise with the stagger, one step after Needs you; the cards move one step later.
7. **And the plan meter in Home's TopBar?** **(call)** Deleted on Home: the tile is the same
   number on the same screen. The tile's whole `Card` is the Popover's trigger and opens the same
   `PlanUsageDetail` (§2.1, by tap). The Workspace TopBar keeps its meter. Home's TopBar gains the
   room for its title.
8. **What shows before a reading, or on a plan with no limits?** The plan tile's slot stays and is
   invisible, as Home's Add Idea keeps its place, so the reading's arrival moves nothing (§1.6
   rule 3); Working stands alone in its column.
9. **Phone layout?** Two columns at every width, `gap-2` as the cards, so on a desktop the tiles
   line up with the two card columns. At 390 px each is about 170 px: the label as a muted
   caption, the number `text-2xl`, the line `text-xs` muted with room for two lines kept
   (`min-h-[2lh]`), so a longer line never grows the tile under the Owner. `Card` at `py-3 px-3
   gap-1`, its elevation whatever #835 leaves cards with. Tap target: the whole plan tile.
10. **Motion?** None new: the Meter's fill already moves at `open`; numbers change in place.

## Plan

- **Files:** `web/src/meters.ts` (`planMeaning(plan)`), `web/src/turn.ts` (`workingTally`,
  `workingWords`), `web/src/components/HomePage.tsx` (a small `HomeTiles` beside `WorkspaceCard`,
  the TopBar's `PlanMeter` removed), reusing `Card`, `Meter`, `Popover`, `PlanUsageDetail` and
  #836's number piece. No new component file, no server change.
- **Red tests first:**
  - `test/meter-levels.test.ts`: `planMeaning` gives "Resets at 14:20" early in a window and while
    Limited; "5h limit by 16:40 at this pace" for 60% used two hours into a 5h window; names the
    week when it reaches 100% first; "Lasts until it resets at 14:20" on a slow pace.
  - `test/turn.test.ts`: `workingWords` says "Nothing is running", "All at work", "Your turn on 2".
  - `e2e/plan-meter-phone.spec.ts`: Home's banner has no plan meter; Home's plan tile shows 62%
    and its line, and a tap opens both windows. The Workspace assertions stay.
  - `e2e/storyboard-01-catch-up.spec.ts`: on 390 px both tiles sit in one row inside the
    viewport, under Needs you; the cards' top doesn't move when the first plan reading arrives.
- **GLOSSARY:** no new term (a tile is the design language's word). Plan usage gains one
  clause: Home says what it means at the pace so far.
- **ADR:** a paragraph in ADR 0070 (#836's numbers and status ADR; if #836 numbers it otherwise,
  its ADR): every number the Owner checks first carries one muted line of what it means now, the
  plan's from the pace so far. ADR 0039 gets an "Amended by #839" line: Home's plan is a tile.
- **Docs:** design language §3.2 (plan usage row: Home's tile, the Workspace TopBar), §3.8 (the
  tiles on Home), §2.4 (a number the Owner checks first is a `Card` tile), §4 (Numbers: the
  meaning line); Storyboards 1, 14 and 18 (Home's TopBar and first screen) and Storyboard 1's
  walk; guide `check.md` (Home and Plan usage); the Home pictures (`home-*-light/dark.png`) from
  `docs-screenshots.spec.ts`. The README shows the board, so it is unchanged; the design specimen
  shows a tile only if #836's specimen section holds the number style.
- **Net lines:** about +60 product (+25 meters, +12 turn, +35 Home, -10 TopBar meter and its
  Home spec lines) and +60 tests. The ticket adds a feature, so its own net is up; this is the
  smallest form found.

**As built (deviations from this Plan):**

- The Working tile counts running Sessions that aren't Finished: a Finished Session's Idea is
  Done, so it is neither at work nor the Owner's turn. With none, its line is "Nothing at work"
  rather than "Nothing is running", which a Finished Session still running would make untrue.
- `workingTally` lives in `status.ts` beside `statusOf`, as one function returning the count,
  its denominator and its words, and its tests are in `test/status.test.ts`: `test/turn.test.ts`
  drives the server, and the words now live in `status.ts`.
- The plan tile's slot before a reading is the tile itself, unseen (`invisible`, `inert`,
  `aria-hidden`), so the row keeps the plan tile's height and its arrival moves nothing; the
  Working tile's line sits at the tile's foot to line up with the plan's.
- The plan tile is a `ButtonCard` whose trigger is its label, "Plan usage", wrapped in the
  Popover's trigger; its Meter's accessible words are `planValueText` and the line.
- The layout and arrival checks are in `e2e/plan-meter-phone.spec.ts` (the reading's arrival
  leaves the cards where they were; both tiles in one row on the first screen) and
  `e2e/home-needs-you-phone.spec.ts` (under Needs you, over the cards), not in Storyboard 1's
  walk, whose helper takes steps rather than layout checks. `e2e/meter-flair-phone.spec.ts`'s
  plan meter crossing now runs on a Workspace's TopBar, as Home has none.
- No ADR 0070 on this branch: the retro carries its line. ADR 0039 gets its "Amended by" line.
- The Design page gains no tile: its 1.8 specimen already shows the `Figure`, and a tile is a
  plain `Card` (3.8).
- Home's guide picture has no plan reading in its seed, so it shows the Working tile beside the
  plan tile's unseen slot.
- Net lines in `web/src`: +148, not +60. `planMeaning` is 44 lines with its comments, the tiles
  94 with their imports, Biome's layout and the Popover's parts.

## Flags

Nothing monumental. Overlaps to settle with the sibling grills: #837 must not also build a stat
or tile piece (Home's tiles are plain `Card`); #838's tick Meter, if it becomes the Meter's look,
is the one the plan tile shows; #835 decides the tiles' shadow, as it does the cards'.

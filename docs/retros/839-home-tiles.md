# Retro: numbers say what they mean, with stat tiles on Home (ticket 839)

## What happened

Home's one number, the plan meter in its TopBar, said "5h 62%" and, from 75%, a level's words;
nothing said whether that pace would last. Whether any Session was at work took a look at each
card. The grill (`docs/grills/2026-12-18-home-tiles.md`, an agent standing in for the Owner)
chose two tiles and deleted the TopBar meter as their duplicate.

## Change

Home has two tiles under Needs you, each a `Card` with a `Figure` and one muted line. Plan usage
shows the fuller window and its Meter; `planMeaning` reads the pace so far from the one reading
("5h limit by 16:40 at this pace", "Lasts until it resets at 14:20", or "Resets at 14:20" while
Limited or too early to judge), and the whole tile opens `PlanUsageDetail` in a Popover. Before a
reading its slot stays unseen, so the cards don't move when it arrives. Working counts the running
Sessions at work of those not Finished (`workingTally`), with "All at work", "Your turn on 1" or
"Nothing at work". Home's TopBar has no plan meter; the Workspace TopBar keeps its own. No new
polling, no server change.

## Notes

- Net lines in `web/src`: +122 (130 added, 8 removed), against the grill's +60; +148 before a
  tightening pass. `planMeaning` and its helper are 37 lines with comments, `workingTally` 12,
  the tiles 73 with their imports, Biome's layout and the Popover's parts. The deviations are
  listed under the grill's Plan.
- The Owner will see Home's TopBar lose its plan meter and gain the two tiles; on a phone they
  sit in the first screen. Before any plan reading, the left tile's slot is empty space.
- Home's crossing glow (the MeterPopover's) doesn't come to the tile, since the grill added no
  motion; the Workspace TopBar's meter still glows, and its flair spec moved there.
- Pictures: Home and capture on the phone, and 20 desktop pictures. Only Home, capture and New
  Workspace on the desktop show Home; the rest had drifted with #836's tabular figures, whose
  retake was phone-only, and were refreshed here. The Home pictures have no plan reading in
  their seed: the page's clock is fixed and the Host's isn't, so the tile's line would read a
  different time each run.
- UX drift: a tile is a new use of `Card` (2.4 now names it), and its line pattern is now in 3.8
  and 4. Way through: Storyboards 1, 14 and 18 describe the tiles; no step or tap added.
- Docs drift: design language 2.4, 3.2, 3.8 and 4, Storyboards 1, 14 and 18, the guide's Check
  page and the glossary's Plan usage; ADR 0039 carries an "Amended by ticket 839" line.
- The tiles are Cards, so three specs that took Home's first Card for the Workspace card
  (shadows and shades, the mouse's lift) now name it, and Home's rise checks the cards one step
  later. The tiles are found by `data-tile`, keeping Card's slot, so the shadow checks count them
  as resting Cards.
- WebKit isn't on the build box, so the iPhone project didn't run locally.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Every number the Owner checks first carries one muted line of what it means now, the plan's from
the pace so far in its one reading, and Home shows them as tiles under Needs you (3.8).

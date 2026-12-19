# Grill: Home's stat tiles become quiet blocks (ticket 851)

19 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner, from ticket
851 and its parent 828, ticket 839's grill and retro (`2026-12-18-home-tiles.md`,
`retros/839-home-tiles.md`), PRINCIPLES.md (9, 11), design language 1.1, 1.5, 1.8, 2.2, 3.8 and
4, ADR 0070, GLOSSARY (Working, Your turn, Plan usage) and the code on `main` (`HomePage.tsx`'s
`HomeTiles`, `Figure`, `ButtonCard`, `ui/card`, `Meter`, `meters.ts`, `status.ts`,
`sinceLook.ts`, `test/theme.test.ts`). The agent's calls are marked **(call)**. Ticket 852 (a
next step lands on its row) is built in the same PR, direct, and reuses what this settles.

## The Owner's asks, summarized

Keep the codebase very tight: change the tiles in place, add no card variant beyond what a quiet
block needs, reuse `Card`, `ButtonCard` and `Figure`, delete rather than wrap. Mobile web first.
Learn the pattern from a polished dashboard rather than copy its values. Every line on Home helps
the Owner decide what to do now.

## What is there today

- Two tiles under Needs you (ticket 839): Plan usage (a `ButtonCard` opening the plan's detail)
  and Working (a `Card`). Each is a bordered card on `card`, at the card's corner, `rounded-xl`,
  with a muted caption label, a `Figure` at the Display size in the Data face, and one muted line
  kept two lines tall. `test/theme.test.ts` holds the tiles at the card's own corner.
- The plan's Figure takes its level's colour past 75%; its line reads the pace ("5h limit by
  16:40 at this pace"). Working's line is "All at work", "Your turn on 1" or "Nothing at work".
  No tile has a status word; the level words ("Nearing the limit", "Limit soon") show in the
  plan's Popover and the Workspace TopBar's meter only.
- Lines with a count or a time in them are one colour, muted; 1.8 says a count inside a
  sentence takes its sentence's colour.

## Questions and answers

1. **What is a quiet block?** **(call)** A tile with no edge and no lift: the `shade-band` fill
   (Primer's `bgColor-muted`, the muted fill 1.5 already names for a group's ground), no border,
   no shadow. The page's cards keep their border; a tile reads as a number set into the page,
   not a thing to open. One class string, `TILE`, on the `Card` or `ButtonCard` it is: no new
   card variant, no CSS utility (`sheet-group` has the same recipe but is a sheet's group, and
   a utility would not override Card's own classes through `cn`). Contrast holds: muted and
   foreground text and the Live and Attention colours are already tested on `shade-band`.
2. **Which corner?** `rounded-lg`, one step below the cards' `xl` beside it (1.5: a surface is
   one step larger than what it holds; a tile is a block set into Home's surface, as a group is
   in a sheet). Its hit area takes the same corner. `test/theme.test.ts`'s tile check flips from
   "the card's own corner" to "`lg` and no other step".
3. **The dot and label line?** **(call)** An 8 px dot (`size-2 rounded-full`, 1.7's
   filled dot) before the label, in the colour the number already speaks: the plan's in its
   Meter's level fill (grey under 75%, Attention, then danger); Working's in Live while any
   Session runs, grey with none. The dot is a mark: it takes no motion (3.12). The label stays a
   muted caption.
4. **The value?** Unchanged: the `Figure` at `text-display`, mono (1.8's Data face).
5. **What status word, from which bands?** **(call)**
   - **Plan usage**, from the levels its Meter's lines already set (`PLAN_LINES`, 75 and 90):
     under 75%, "Room left"; then 2.2's level words, "Nearing the limit", "Limit soon"; while
     Limited, "Limited", whatever the reading. One function beside `planWords`, `planStatus`,
     which the Popover and TopBar don't use (they keep saying nothing while it is low).
   - **Working**, from the states the tile counts (2.2's set): "Working" while any running
     Session is at work, "Your turn" while some run and none is at work, "None running" with
     none. GLOSSARY avoids "idle", so it isn't the word. The line keeps how many are the Owner's
     ("Your turn on 2"); where both say Your turn, the word is the state and the line its count.
   - The word sits under the number, `text-xs font-medium`, in the foreground or, for the
     plan past a line, its level's colour (`LEVEL_TEXT`), so it never reads louder than the
     number.
6. **Ink in the line: which lines?** **(call)** The tiles' lines and the Workspace card's
   "Since you last looked" line, Home's one change line. Only the number or time is in ink
   (`text-foreground font-medium`), the words stay muted: "5h limit by **16:40** at this pace",
   "Week limit by **Fri 16:40**", "Your turn on **2**", "Since you last looked: **2** Moves,
   **1** Idea Done". A window's name ("5h") is a name, not the figure, so it stays muted. One
   small piece, `Ink`, beside `Figure`, finds the figures in a line it is given; the words come
   from the same functions as today, so nothing about what the lines say changes and their tests
   stand. 1.8 gains the rule; a count in a sentence elsewhere keeps its sentence's colour.
7. **Does the screen reader hear anything new?** The status word is text in the tile, so yes, in
   reading order after the number; the plan Meter's `aria-valuetext` gains it before the line.
8. **Does the tile grow?** By the status word's line (16 px). The tiles keep one row at 390 px
   and stay in the phone's first screen (checked by `plan-meter-phone`'s first-screen test).
   The plan tile's slot before a reading stays unseen and the same height, so its arrival still
   moves nothing.
9. **Motion?** None new. The press stays `decor-press` and `pressable` on the plan tile.

## Plan

- **Files:** `web/src/components/HomePage.tsx` (`TILE`, the dot and status word, `Ink` in the
  lines), `web/src/components/Figure.tsx` (`Ink`), `web/src/meters.ts` (`planStatus`),
  `web/src/status.ts` (`workingTally` gains `status`), `DesignPatterns.tsx` (a tile in 3.8's
  specimen).
- **Red tests first:**
  - `test/meter-levels.test.ts`: `planStatus` gives "Room left" at 74, "Nearing the limit" at 75,
    "Limit soon" at 90, "Limited" while Limited at 40.
  - `test/status.test.ts`: `workingTally`'s status is "None running", "Working", "Your turn".
  - `test/theme.test.ts`: `TILE` rounds at `lg` only, sets `border-0` and `bg-shade-band`.
  - `test/design-specimen.test.ts`: the Design page draws a tile with `TILE` and `Ink`.
  - `e2e/plan-meter-phone.spec.ts`: the plan tile has no border and no shadow, its ground is
    `shade-band`, its corner 10 px; it says "Room left"; its line's time is in the foreground,
    its words muted.
  - `e2e/home-needs-you-phone.spec.ts`: Working says "Your turn" with "Your turn on 6", and the
    6 is in the foreground.
- **GLOSSARY:** no new term.
- **ADR:** one line in ADR 0070 for ticket 851.
- **Docs:** design language 1.8 (ink in a change or meaning line), 3.8 (the tiles as quiet
  blocks, the dot, the status word, the card's change line); the specimen; Storyboard 1's first
  screen; the guide's Check page. Pictures: CI skips them until ticket 865's one pass; the retro
  names the scenes.
- **Net lines:** about +35 in `web/src` (`Ink` 15, `planStatus` 6, the status word 3, the dots
  and the tile classes 10). The tiles change in place.

## Flags

Nothing monumental. One reversal: 839's grill put the tiles at the card's corner; this puts them
one step below. One rule widened: 1.8's "a count in a sentence takes its sentence's colour"
keeps for every sentence but a change or meaning line, where the figure is in ink.

## As built

Code review renamed the Working tile's label to **Sessions**: with the label "Working" the tile
read "Working / 2 of 3 / Working" while any was at work. The label now names what is counted and
the status word ("Working", "Your turn", "None running") its state, so the tile reads "Sessions
/ 2 of 3 / Working" at a glance.

# Retro: Home's stat tiles become quiet blocks (ticket 851)

## What happened

Ticket 839 built Home's two tiles as bordered Cards at the cards' own corner, each a number and
one muted line. Beside the Workspace cards they read as two more things to open, and their
numbers said nothing about where they stood until the line was read. The grill
(`docs/grills/2026-12-19-quiet-tiles.md`, an agent standing in for the Owner) found nothing
monumental.

## Change

A tile is a quiet block: `TILE` puts it on `shade-band` with no border and no shadow, at
`rounded-lg`, one step inside the cards. Each has a dot and label line (`TileLabel`), the dot in
the plan Meter's level fill or Live while any Session runs; its `Figure` as before; a status
word under it (`TileStatus`): `planStatus` gives "Room left", "Nearing the limit", "Limit soon"
or "Limited", and `workingTally` gains "Working", "Your turn" or "None running". In the tiles'
lines and in "Since you last looked", `Ink` puts only the number or time in ink, from
`inkParts`; a window's name stays muted. The plan Meter's accessible words gain the status word.
The Design page's 3.8 shows a tile.

## Notes

- Net lines in `web/src`: +123 (146 added, 23 removed), against the grill's +35. The three tile
  pieces with their comments are 50 lines in `Figure.tsx`, `inkParts` 21 in `meters.ts`, the
  specimen's tile 17, and the tiles grew by the dot, the word and the Popover trigger's wrapper.
  No CSS, no new file, no new card variant.
- Before a reading the plan tile is unseen and its status word empty; an empty word took no
  height, so the reading's arrival moved the cards 2.7 px. The word keeps one line's height
  (`min-h-[1lh]`) and `plan-meter-phone` passes again.
- The Working tile's word and line both say "Your turn" when none is at work: the word is the
  state, the line its count. Accepted rather than inventing a new word.
- UX drift: 1.8's rule that a count in a sentence takes its sentence's colour gains one
  exception, the change or meaning line. Way through: unchanged; no step or tap added.
- Docs drift: design language 1.5 (the tiles at `lg`), 1.8 and 3.8, ADR 0070's line,
  Storyboard 1's first screen and the guide's Check page.
- Pictures (left for ticket 865's one pass, which CI skips until then): `home` and `capture` on
  the phone and the desktop show the Working tile and, where a Workspace has moved, the card's
  inked line; `new-workspace` on the desktop shows Home behind its Dialog. No guide picture
  shows the Design page.
- iPhone (WebKit) ran locally on the specs this PR touches.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Taken into ADR 0070's line for ticket 851: a stat tile is a quiet block, the muted fill with no
border or shadow one radius step inside the cards; its number carries a status word from its
bands, and in a change or meaning line only the number or time is in ink.

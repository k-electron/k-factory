# Retro: one status set and tabular figures (ticket 836)

## What happened

A state read differently by page. The Session row said "Running", "Waiting for you" and
"Finished" in three badges, with "Your turn" beside them; Missing was an attention badge on Home
and an outline one on the Design page, whose Stopped was red; the words lived in `attention.ts`,
`turn.ts` and `ending.ts`. Two changing numbers took tabular figures and a dozen didn't, and no
denominator or unit was muted.

## Change

`STATUS` in `web/src/status.ts` gives each state one label, one colour role and one mark, and
`statusOf` picks a Session's one state. `StatusBadge` draws it as a filled Badge with its mark;
`StatusMark` gives the chip, the TopBar, Needs you and Waiting's notice the same mark. The Badge
keeps `secondary`, `attention` and `outline` (a label, never a state). The body sets tabular
figures, `.markdown` proportional ones, and `Figure` draws a reading's value strong with its unit
and rest muted; tokens read "84K of 200K". Design language 1.1, 1.7, a new 1.8 Numbers, 2.2's
Status table, 3.2 and 4 say so, and the Design page draws every state from the set.

## Notes

- The Owner will see one badge, after the words, on the sheet's Session row and on each History
  row, in place of up to three badges and a word. A running Finished Session shows Finished;
  Waiting or the Bell outranks it.
- The grill's deviations are listed under its Plan: three more neutral states for Recover, a
  badge's dot that rests, the file layout, and the net lines.
- Net lines in `web/src` went up by 76, not down by 40 as the grill guessed: the new files are
  127 lines, and Biome lays a Figure out over more lines than the text it replaces. What went:
  `SessionBadges`, `TurnWords`, `AttentionIcon`, `AttentionMark`, four Badge variants, the words
  in three files, six local `tabular-nums` and the specimen's hand-written badges.
- The guide pictures moved by more than the three the ticket names: tabular digits change the
  width of every time and count, so 32 phone pictures were retaken.
- UX drift: Missing gains `FolderX`; Transcript missing loses its attention wash; FlowTabs' More
  is `muted-foreground` in light too, a step darker than before. Way through: unchanged.
- Docs drift: Storyboards 2 and 11 and the guide's Check page now describe the one trailing
  badge; the glossary gains Running and Cleared.
- WebKit isn't available on the build box, so the iPhone project didn't run locally.

## For ADR 0070

A state is a filled Badge from one set (`STATUS`, design language 2.2), the same on every page,
and every figure is tabular, a reading's denominator and unit muted (1.8).

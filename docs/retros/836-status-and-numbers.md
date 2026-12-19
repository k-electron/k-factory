# Retro: one status set and tabular figures (ticket 836)

## What happened

A state read differently by page. The Session row said "Running", "Waiting for you" and
"Finished" in three badges, with "Your turn" beside them; Missing was an attention badge on Home
and an outline one on the Design page, whose Stopped was red; the words lived in `attention.ts`,
`turn.ts` and `ending.ts`. Two changing numbers took tabular figures and a dozen didn't, and no
denominator or unit was muted.

## Change

`STATUS` in `web/src/status.ts` gives each state one label, one colour role and one mark, and
`statusOf` picks a Session's one state. `StatusBadge` draws it as a Badge with its mark (in its quiet pair since the amendment below);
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

## Amended after a check of the reference's real styles

- A `Figure` is data and draws in the code face at the size of the words around it (1.2's new
  Data style, 1.8); a count in words keeps the text face.
- A count beside a heading is muted whole: `StopCount` and a Progress fold's count, which is no
  longer a `Figure`.
- `StatusBadge` draws its role's quiet pair: new `live` and `done` Badge variants, a 14% tint of
  the hue with words a fifth of the way to the foreground, both `color-mix` of the status token in
  Tailwind's theme; Attention keeps its wash, Danger gets none (no state is Danger).
- UX drift the Owner will see: every Live badge (Working, Your turn, Running) is a pale green
  pill and Finished a pale purple one, where both were grey; readings in the meters' popovers and
  a chip's "3 of 5 done" are in Monaspace Neon; stop and tab counts are grey.
- Net lines in `web/src`: the amendment adds 41 (28 in the app, 13 for the Design page's new
  example), so the ticket ends at +117. The two variants and four theme lines are the cost of the
  pair; nothing could be deleted for it.
- The code-size scan from ticket 834 isn't on `main` yet. Once it is, it flags `Figure`'s
  `font-mono` without `text-code`; the merge exempts `Figure.tsx` there, since a Figure is data,
  not code.

## For ADR 0070

A state is a Badge from one set (`STATUS`, design language 2.2), the same on every page, drawn in
its role's quiet pair (1.1); every figure is tabular, a reading's value is data in the code face
with its denominator and unit muted, and a count beside a heading is muted whole (1.8).

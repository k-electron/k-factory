# Retro: spacing by role, stepping up with the screen (ticket 857)

## What happened

Every card set its own padding (16 px on a Workspace card, 12 px on a tile, 4 px and 12 px on
Needs you's list), every grid its own gap, and nothing grew on a wider screen. The grill
(`docs/grills/2026-12-19-spacing-by-role.md`) ran with an agent standing in for the Owner;
nothing in it was monumental.

## Change

Two Tailwind spacing tokens in `index.css`, stepping up at 768 px and 1024 px: `--spacing-card`
(16, 18, 20 px) and `--spacing-grid` (8, 12, 16 px), read as `p-card`, `gap-grid`, `gap-card`
and `w-card`. `Card` carries `p-card` itself, and its Header, Content and Footer lost shadcn's
`px-6`, so no card sets a padding; Needs you's list card is `size="rows"`, which keeps the token
at its sides and 4 px above and below, as its rows bring their own room. Home's tiles and
Workspace cards stand `gap-grid` apart, Home's groups `gap-card` apart, and a Settings section's
heading stands `gap-grid` over its content. The Design page's 1.3 specimen measures both tokens
at the screen's step. `test/spacing.test.ts` fails on a card's own padding, a string constant it
passes included.

## Notes

- Net lines in `web/src`: +39 (+58, -19), not the grill's +10. The tokens and their two media
  rules are 21 lines with their comment, the Card's `size` prop and its comment 10, and the
  specimen's two measures 5; the deletions are the per-card values, which were one class each.
- Phone changes, all from the grill: a tile's padding 12 to 16 px (8 px taller; its words still
  fit two lines at 375 px, checked with a plan reading), Needs you's rows 4 px further in, in
  line with a Workspace card's words, and a Settings section's heading 12 to 8 px over its
  content (1.3's "between related items").
- Design language 1.4's size table had its Minimum row cut off below a paragraph; it was put
  back while 1.3 was edited. Biome formats Markdown here, so the 2.4 table was realigned by it.
- Pictures retaken, phone and desktop: `home`, `capture` and `new-workspace` (Home behind a
  Dialog), `settings`, `settings-k-factory`, `stage-editor` (Settings behind a sheet) and
  `update-now`; the phone's `new-workspace` and `stage-editor` came out the same.
- UX drift: none; the space is chosen by role, the phone's first screens keep their order. Way
  through: unchanged. Docs drift: 1.3, 2.4's Card line, ADR 0070 and Storyboard 1's wide screen
  were updated here; the guide's words describe no spacing, so only its pictures changed.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Taken into ADR 0070's line for ticket 857: a card's padding and a grid's gap are the `card` and
`grid` spacing tokens, stepping up at 768 px and 1024 px, and no card sets its own padding.

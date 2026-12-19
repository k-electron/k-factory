# Retro: the Title is 16 px (ticket 832)

## What happened

The design language gave the Title, the TopBar's place name, as 18 px, and the Design page's
specimen drew it at 18 px. The TopBar itself set no size, so its name inherited 16 px. The
Owner chose 16 px, so the docs and the specimen change, not the app.

## Change

The TopBar's place name sets `text-base` itself, so its size no longer rides on inheritance.
Design language 1.2 gives the Title as 16 px, and the Design page's Title specimen and its
chapter headings, which it shows at Title size, take the same classes. Three checks in
`test/one-of-each.test.ts` hold the TopBar, the specimen and the doc to 16 px semibold.

## Notes

- The Title and the Heading are now the same size; weight alone tells them apart (600 and
  500). That is the Owner's choice; ADR 70 records it.
- UX drift: none in the app; the Design page's chapter headings are 2 px smaller.
- Way through: unchanged.
- Docs drift: design language 1.2 now matches the app, and ADR 70 collects this and the other
  foundation changes from the design study's tickets. No guide picture changed, since the
  app already drew 16 px.
- The branch and its worktree are removed with the merge.

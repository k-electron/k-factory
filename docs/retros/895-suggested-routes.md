# Retro: Routes say why, and a Stage suggests its next step (issue 895)

## What happened

Ticket A of spec #894 (grill `2026-12-20-suggested-choices`, ADR 0072): the Idea sheet now
recommends the step Matt Pocock's process calls for, with a one-line reason, and the Flow picker
shows when to pick the picked Flow. Built test first: a Red commit with a failing test for each
acceptance criterion, then Green.

## Change

- **Routes** gain `reason` and `suggested` end to end: the `routes` table, the store (suggesting
  one unmarks its Stage's other in the same transaction), the API's Route and `PATCH
  /api/routes/:id` (a reason is one line; a mark is a boolean), and `DEFAULT_ROUTES` with the
  spec's reasons and marks. The Flows' default lines are now the spec's drivers.
- **Migration 34** (schema 35), frozen literals as 33's: adds the two columns, then gives each
  Route still as shipped (its Stage's, its own and its target's names) its reason, and the first
  such Route of a suggesting Stage its mark; a Flow line still as shipped becomes its driver.
  Research's "Answered" (#893) is in the list and matches only once #893's migration has run.
- **`routeLayout`** in `place.ts`, pure: `suggest`, `fork` or `single`. `moveOffers` puts the
  suggested Route first through it, so the sheet's Buttons and Move to share one order.
- **The sheet**: the suggested Route's Button has "Suggested: {reason}" under it, above the
  Continues line, joined by `aria-describedby`; the next Route its reason; a single Route its
  reason. A fork looks as before until #896.
- **Move to**: a Route item's quiet line starts with its reason, "Suggested: " first on the
  suggested one.
- **The Flow picker**: the picked Flow's driver under its trigger as a FieldDescription, the
  trigger described by it, fading in anew with each pick.
- Docs: the guide's Steer, Capture and First day pages, Storyboards 6 (with #896's gap) and 7,
  and §2 of the design language ("A suggestion says why", the worked example).

## Notes

- Where a suggested Route is a Button, it is always the first, so in Move to "Suggested: " shows
  only once a Stage of the Owner's has a suggested Route past the two Buttons, which the
  layout can't make today; the words are there for Move to alone all the same.
- Two existing specs and three unit tests read the old Flow lines and now read the drivers;
  `upgrade.test.ts`'s #887 test now ends on the drivers too.
- A Flow line the Owner edited can't be set at schema 15, before descriptions existed, so that
  case is in `store-app.test.ts`, rewound to schema 34.
- The committed grill record wasn't Biome-formatted, so lint failed on the branch; formatted in
  a commit of its own.
- `e2e/routes.spec.ts`'s "small work goes to Implement" fails about one run in three on the
  phone here, reading only the Prompt's last wrapped line in the terminal; it fails the same way
  on #893's branch, so it isn't this change's.
- UX drift: none. Reasons are quiet `text-xs` lines in the place §2 already gives a Route's
  note; no Badge or colour; no step or tap added.
- Docs drift: the guide's pictures, walkthroughs and the demos page still show the old lines;
  #898 retakes them, so `docs/screenshots` is untouched here.

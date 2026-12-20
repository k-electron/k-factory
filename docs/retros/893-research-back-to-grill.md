# Retro: Research's findings go back to Grill (issue 893)

## What happened

A follow-up to spec #885: research findings feed back into grilling, as Prototype's verdict
already did. Research's only default Route finished the Idea, so nothing offered the way back.

## Change

- `DEFAULT_ROUTES`: Research offers "Answered" to Grill first, named as Prototype's is, then its
  unnamed Finish, which a research ticket on a wayfinder map still takes.
- Migration 34 (schema 35), frozen SQL in migration 33's shape: Research gains "Answered" at
  position 0 only where its Routes are still the shipped Finish alone, and only with a Grill to
  go to.

`upgrade.test.ts` holds the untouched and edited variants; the Routes spec takes Answered from
Research's sheet to Grill's line on phone and iPhone.

## Notes

- Finish stays: dropping it would change a Route the Owner never asked to lose, and a plain
  Move can always finish (ADR 0009), but the sheet offers it in one tap.
- Grill's Return Prompt already names research findings, so nothing else changed.
- `store-app.test.ts`: the undo is a no-op, as for 33 (data only).
- UX drift: none. The sheet's Routes group shows one Route more at Research, the same control
  as at Prototype; no Storyboard step or tap was added.
- Docs drift: none left. The guide's Take a Route and ADR 0009 say so; no guide picture shows
  Research's Routes.
- The branch and its worktree are removed with the merge.

# 682: a home screen icon for iPhone

## Went well

- k-bench had already met this (its issue 62), so the fix was known: iOS takes a PNG `apple-touch-icon`, not the SVG favicon.

## Went badly

- The page asked iOS for a full-screen web app from the start but gave it no icon, so Add to Home Screen showed a picture of the page. Nothing checked what a home screen icon would be.

## What review found (two passes)

- Standards: one PNG in `web/public`, linked from `index.html`; a unit test reads the PNG's header for its size and that it has no alpha.
- Spec: 180 by 180, drawn from the favicon, linked. It is square and opaque because iOS rounds the corners and fills see-through ones with black.

## Findings that affect real use

- Yes: k-factory on the Owner's home screen now shows its own icon.

## Did the UX drift?

- No.

## Did the docs drift?

- No. The first-day guide already says k-factory opens from its icon.

## Change

- None.

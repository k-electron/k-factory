# Retro: a phone and a desktop walkthrough in the README (#793)

Feature work, grill route ([grill](../grills/2026-12-17-walkthroughs-and-guide-pictures.md)).

## What happened

The README now opens its tour with two animated walkthroughs of the main day, one on a phone and
one on a desktop: Home, the board, an Idea dropped into the queue and started, its Prompt sent,
a Waiting Session's question, and an Idea moved to Review by its Route. `e2e/walkthrough.spec.ts`
walks it on every e2e run; `pnpm docs:walkthroughs` records it on the build box with a caption
per step and a ring where each tap lands, and `scripts/walkthroughs.ts` turns each video into
`docs/walkthroughs/<device>.webp`. The seed and the placeholder Home moved to `e2e/docs-seed.ts`,
shared with the docs' pictures.

## What went well

- The docs' seed gave the walk a believable board at once, with a Waiting Session in it.
- Looking at a contact sheet of frames caught both recording faults before anything shipped.

## What went wrong

- The first phone video filled a quarter of its frame: Chromium records at the page's CSS size,
  so asking for the Device's pixel size padded it with grey. The video size is the viewport.
- The first run hung two minutes on a wrong locator, since the walk's taps had no timeout of
  their own. Each tap now gives up after ten seconds.
- A caption along the very bottom hid the terminal's keys and the view switch. It sits above them.

## What to keep in mind

- A walk that runs in CI without recording keeps the README honest: a changed step fails there,
  and `pnpm docs:walkthroughs` makes the pictures again in the same PR.

## After CI

- On GitHub's run the question showed in both the terminal and the phone's Reading view before the check ran, so the check matched two places. It now asks for the first, since on desktop only the terminal shows it.
- The walk closed its context with a read still in flight, which can fail the walk once its last check is fast. It now lets go of its routes first, as the screenshots spec already did.

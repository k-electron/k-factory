# Retro: a full sheet rests on a whole pixel (ticket 824)

## What happened

The docs picture of the Idea sheet failed on CI again (PR 823), the kind ticket 664 had fixed
by waiting for the page to rest. Its lead was right: the first Ticket rows' titles, and a
meter's ticks, drawn about a pixel off. Running the pictures with every CPU kept busy
reproduced it locally, 1 in 32.

## Cause

A full sheet is 92% of the screen tall, 771.875 px on the Pixel 7, so it rested 0.125 px below a
whole pixel. The sheet is a layer of its own, and on a busy machine its text landed on one pixel
or the next depending on when the layer was drawn.

## Change

The tallest sheet is rounded down to a whole pixel with CSS `round()`. A test checks that a
full sheet rests on a whole pixel. The 17 phone pictures with a sheet were drawn again; each
moved by an eighth of a pixel. Under the same load, 48 runs of the three pictures passed.

## Notes

- A sheet shorter than the screen still takes its content's height, which can be a fraction;
  no picture shows one, so it's left.
- Waiting longer for the page to rest would not have helped: the off-by-one state was stable
  for Playwright's whole retry.

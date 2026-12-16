# 715: the sheet rests the frame its slide ends

## Went well

- Main's iPhone run kept every frame's place and style, so the second failure showed the same shape as the first: the slide nearly done, one frame about 440 px down, then rest. Both times the sheet had no `data-rested` yet in the bad frame.
- Making Base UI say the open finished late, with one more animation it waits on, reproduced the gap in Chromium: the sheet was still unrested the frame after its slide ended.

## Went badly

- The sheet waited for Base UI's word before it even listened for its slide's end (#683), and on a busy WebKit that word comes late. What WebKit draws in that gap was never pinned down; the fix closes the gap rather than explaining the frame. The top-edge test now records Base UI's own variables on the sheet, should a frame drop again.

## What review found (two passes)

- Standards: one listener while the phone's sheet is open, on the popup's own transform transition, with `flushSync` as the existing arrival uses; no sleep in the test.
- Spec: the sheet rests in the frame its slide ends; Base UI's late finish still rests it when the slide ended earlier or there was no slide.

## Findings that affect real use

- Yes: on a busy iPhone the sheet could flash far below its place for one frame as it arrived. Closed here, on the best evidence there is.

## Did the UX drift?

- No. The slide and rest are the same; the rest comes on time.

## Did the docs drift?

- No.

## Change

- Listen for an element's own end of motion from the moment it starts, not from a library's later word that it finished.

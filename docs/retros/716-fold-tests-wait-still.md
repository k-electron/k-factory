# 716: the fold tests wait for a still Reading view

## Went well

- k-bench's lesson and #683's both pointed at the same weak spot: a wait on `getAnimations()`, which WebKit on a busy runner can fill late, and fixed pauses after a scroll.
- One wait now serves the whole file: the listed animations run out, then nothing in the view moves for three frames. The file's three `pause()` calls are gone.

## Went badly

- No Red: Chromium, even with the view's animations hidden from the list, passed the old waits. The fix is a best guess from the one iPhone sighting, where a frame drew the fold's line about 109 px above the one before it, which fits `before` being read while the view still moved.

## What review found (two passes)

- Standards: no sleep or retry left in the file; the stillness wait reads state the page shows (scroll, height, the content's transform, each fold line's place).
- Spec: every check is the same; only when each is read changed.

## Findings that affect real use

- None known. If the jump was the app's, the next iPhone run will show it again with the view at rest before the tap.

## Did the UX drift?

- No.

## Did the docs drift?

- No.

## Change

- None.

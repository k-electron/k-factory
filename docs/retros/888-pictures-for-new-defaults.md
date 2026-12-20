# Retro: pictures, walkthroughs and demos for the new defaults (ticket 888)

## What happened

#886 dropped the Review Stage from the defaults and retook the guide pictures in its last commit.
This ticket re-recorded the README's two walkthroughs from a fresh build, so the board's lines run
Build on to Retro, and checked every retaken picture's alt text in the guide and README against
what it shows; none needed a change.

## Notes

- The demos page, outside the repo: the ten demos that showed Review or its Routes (the tour, the
  AI-DLC Pipeline, Routes, Flows, both drags, Small work, Routes in order, a Stage's editor, the
  chip glide) were rewritten onto Spec's Needs more grilling, Build's Route to Retro or Build's
  editor, re-recorded and their text rewritten. Three were before-and-after clips; they are now
  single clips of the current app. One new entry shows Build merging and going on to Retro.
- The page's renderer broke on entries whose list of shown steps was one sentence; it now takes
  either, so every entry draws again.
- Other demos record the board in passing and may still show a Review Stop on Grill's line; they
  are not about Review and were left as they are.
- UX drift: none. Docs drift: none left; the picture check passes without updating.

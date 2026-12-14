# Retro: ticket 192, Settings' lists, folds and the theme move smoothly (this PR)

**Went well**

- The board's glide (`useGlide`, ticket 188) did the lists with no new motion code: the Pipeline
  tab and the Stage editor mark what moves, so a Stage or Route moved slides, one added or
  removed fades, and the fields below follow by transform. The Return Prompt is one more marked
  field, so it fades in as Continue is picked.
- The theme cross-fade already existed for the Design page (`crossFadePage`, issue 398); the
  Appearance switch, and the Device's own switch, now go through it, and one CSS rule keeps
  every element's own transition off while it runs.
- Seven phone e2e tests measure it: View Transitions counted and no `transitionrun`, layout shift
  around each move, and an opacity animation where something arrives.

**Went badly**

- The first Stage test expected Spec to start sixth; it starts seventh, so the move looked like a
  click that missed, and time went on chasing the click. It now adds a Stage of its own, whose
  place it knows, and moves that.
- A fade on Radix's CollapsibleContent never ran: it mounts with its animation held. The fade
  sits on a block inside it instead, which mounts as the fold opens.
- The fold test read the recorded animations a frame before the start was told, and a filter
  rewritten by the formatter kept the old condition for a run.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: see the PR's Review section.
- Spec: the Done fold already faded its chips in through the board's glide; a test now pins it.

**UX drift:** none. Folds fade their content in; a closing fold folds at once, as before, with
the Reading view keeping its line under the thumb (ticket 236).

**Way through:** no step changes.

**Did the docs drift?** The gap rows in Storyboards 16 and 17 are gone, and 16's Route move reads
as built.

**Change**

- When a test's act seems to do nothing, read the state before the act as well as after, rather
  than trusting the expected starting place.

# Retro: issue 540, the Idea sheet's top edge drops for a frame as its slide ends (this PR)

Twice on the iPhone shard (PR 550, then PR 562), the sheet's top read about 450 px below where it
was for one frame at the end of its slide, then landed. Diagnostics on a branch that is never
merged logged every frame of 54 openings in WebKit. One opening caught it: the sheet's height and
attributes were unchanged, but its computed transform went from 30 px to 449 px and then to
`none`.

**Root cause.** The rule that takes the sheet's transform and layer away at rest
(`[data-open]:not([data-starting-style], …)`, for WebKit's clip through a transform, Storyboards 2
and 3) matched from the slide's second frame. Base UI keeps `data-starting-style` for only one
frame. So every opening slid from its closed translation toward `none`, and its layer was dropped
(`will-change: auto`) as the slide began. In Chromium that draws fine. In WebKit, on a busy
phone, the end of that slide drew one frame far below. Now the rule keys on `data-rested`, which
`AppSheet` sets when Base UI reports the open has finished (`onOpenChangeComplete`) and clears as
soon as the sheet is asked to close. The slide runs between two translations on its own layer,
and the step from the last one to `none` has no transition.

**Went well**

- The diagnostic logged each frame's transform, attributes and `will-change`, not just its top.
  One caught frame, beside the normal ones, showed the rule switching at the slide's start, which
  its own comment said it shouldn't.

**Went badly**

- The first diagnostic (24 openings) caught the frame but logged only four attributes. The second
  (30 openings, every attribute and transition) didn't catch it again. The fix rests on the one
  frame and on a rule that plainly did the wrong thing, not on a second catch.

**What review found** (two passes, one after the other, because I have no subagent tool)

- Standards: the new test reads frames as the existing top-edge test does. No `#N` in web/src.
- Spec: the new phone test holds the sheet on its layer, between translations, for every frame of
  the slide, and with neither at rest. Unfixed, it fails in Chromium too, so every run guards it.
  The top-edge test stays as it is.

**UX drift:** none. The slide looks the same, and at rest the sheet carries no transform, as
before.

**Did the docs drift?** No page describes the rule; its comment in `index.css` now says why it
waits for the end. The branch and worktree go with the merge.

**Order:** issue 540 leaves the order. Issue 553 had its third sighting on PR 563; with the iPhone run no longer gating (PR 566), it waits just before issue 565, after the feature work.

**Change**

- A rule meant for "at rest" keys on a state that says the motion has ended, not on the attribute
  that only says it began.

# Retro: issue 407, a section tapped before its part had drawn did nothing (this PR)

**Went well**

- The flake showed on PR #406's CI, on a change that doesn't touch the Design page, and ran red
  one time in six on `main` too, so it was filed and fixed on its own rather than retried.
- Throttling the CPU twentyfold in the new test makes the race certain: it failed 4 of 4 before
  the fix and the Design specs pass 110 of 110 after it.

**Went badly**

- The first reading blamed the page change's View Transition swallowing the tap, and a wait for it
  happened to pass 220 runs; a check that the transition was still running when the tap came
  passed every time, which ruled it out. The real cause was ticket 284's progressive drawing: a
  tap on a section of a part not drawn yet called `goTo` for an id that wasn't in the page, and the
  link had already prevented its default. The issue's first "Why" is corrected.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: none; `flushSync` in a click is how `pageTransition.ts` already draws a change at
  once.
- Spec: the test now checks the Owner's case (a tap before the part draws) instead of waiting it
  out, so the old Sections test keeps tapping as soon as the page shows.

**UX drift:** none: the page now does what design language §3.1 says of going to a section.

**Way through:** Storyboard 18 unchanged; the tap that went nowhere is gone.

**Did the docs drift?** No page described the gap. The branch and worktree go with the merge.

**Change**

- A page that draws in parts checks each way into a part not drawn yet (an address, a link, a
  search) in the same PR that splits the drawing.

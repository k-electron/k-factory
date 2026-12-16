# Retro: issue 521, a Host refresh seemed to fade a Home card in again in WebKit (this PR)

**Went well**

- k-bench's lesson (its #242 and #243) was to check first whether a refresh remounts what the
  Owner sees. It doesn't here: no card moved again, in either browser. The one 200 ms
  `motion-fade-in` was the new Idea's dot coming in on its card's picture, as the design language
  has it (3.12, `decor-appear`).
- Reading the test as the refresh draws, without its 300 ms wait, showed the same fade in
  Chromium, so the cause was clear without a local WebKit.

**Went badly**

- The test held "no entrance at all" a fixed time after the count changed, which only a fast
  runner met. It now leaves out what a picture gains, reads at once, and has one sleep fewer.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: a check that the new dot was still fading would have depended on the runner's
  speed, so it's left out.
- Spec: the test runs in WebKit again, untagged.

**Findings that affect real use:** none; the app did as designed.

**Did the UX drift?** No.

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- None.

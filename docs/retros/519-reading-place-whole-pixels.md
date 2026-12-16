# Retro: issue 519, the Reading view moved what the Owner reads 2 px in WebKit (this PR)

**Went well**

- k-bench had met this (its #315 and #317) and set the scroll outright from where the anchor is
  measured. k-factory's port added each move to where the view stood instead, so a browser that
  keeps scroll positions in whole pixels, as WebKit does, carried each rounding into the next.
- That made it testable in Chromium: the new test drops the fraction from the Reading view's
  scrollTop, as WebKit does, and moves a turn above the place by 0.4 px eight times. The place
  drifted 3.2 px before the fix and holds within 1 px after.

**Went badly**

- WebKit's system libraries couldn't be installed on the build box, so whether this is all of
  the iPhone's 2 px is only known from CI's iPhone run.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the place's `at` was only written once the scroll was set outright, so it's gone;
  a rounding under a pixel short of the end no longer starts a glide of its own.
- Spec: both of issue 519's tests run in WebKit again, untagged.

**Findings that affect real use:** fixed here; on an iPhone, what the Owner reads crept as turns
landed or Markdown reflowed above it.

**Did the UX drift?** No.

**Did the docs drift?** No: the hook's own comment says it. The branch and worktree go with the
merge.

**Change**

- None.

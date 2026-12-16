# Retro: issue 678, the docs' terminal screenshot found an animation still running (this PR)

**Went well**

- The issue named the cause and the fix: `atRest` waited only for the animations running when
  it was called. It now waits again for any that started meanwhile, until a frame passes with
  none running, and the check that none runs stays.

**Went badly**

- It failed twice on unrelated PRs (#677 and #689) before it was fixed, and the second time I
  filed it again before finding #678. I closed the copy (#690).

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: only running animations are waited for, so a paused one can't hold the wait for
  ever, as one could before.
- Spec: the wait loops until the page is at rest, and the spec still fails if it never is.

**Findings that affect real use:** none; test-only.

**Did the UX drift?** No.

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- Search the open issues by the failing test's name before filing a flake.

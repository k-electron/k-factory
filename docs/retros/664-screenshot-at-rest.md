# Retro: ticket 664, the idea-sheet docs screenshot differed on a busy runner (this PR)

**Went well**

- Repeating the scene six at a time on this machine failed every time, which made it a fault to
  find rather than a flake to wait out.
- A probe of the rows' boxes ruled out layout: under load and alone they were the same to the
  quarter pixel. A count of the page's animations then told the two apart: alone, nineteen fades
  were still running when the picture was taken; under load, none were.

**Went badly**

- Every docs picture was taken with Playwright's `animations: "disabled"`, which finishes a
  running animation for the shot. A section finished that way paints its text on a layer of its
  own; the Ticket titles, at half pixels, then land a pixel from where they rest once the fade
  has ended by itself. So the baselines showed a frame the Owner never sees, and a busy runner,
  which reached the picture after the fades had ended, drew what the Owner does see.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: none from the smell baseline.
- Spec: the scene now waits for the page to rest and checks that it has; only the two
  idea-sheet pictures changed, each by the Ticket titles' pixel. Under load they now pass twelve
  times out of twelve, where they failed twelve out of twelve.

**Findings that affect real use:** none: the pictures in the docs are what the Owner sees.

**Did the UX drift?** No: tests and pictures only.

**Did the docs drift?** `docs/agents/docs.md` says a picture is taken at rest. The branch and
worktree go with the merge.

**Change**

- None.

# Retro: issue 443, Back after creating a Workspace (this PR)

**Went well**

- Logging every history call in the flaky spec showed the cause on the first failing run: after
  the new board took the Dialog's entry, Home opened the board a second time, by a push that a
  late page change applied after the test's Back.
- Drawing each View Transition's change 300 ms late, as a busy phone does, turned a one-in-five
  flake into a spec that fails every run, so the fix went Red then Green.

**Went badly**

- The flake sat open for a morning and hit two other PRs' gates (#445, #450) before anyone took
  it; the first guess in the issue (the spec's Back racing the replace) was close but not it.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the effect clears its own trigger, so its other dependencies can't land the board
  again; the comment says why. The stand-in's delay is a named constant the wait is drawn from.
- Spec: issue 443 asked for the race fixed in the app or the spec, never a retry; it is fixed in
  the app, and the original spec now passes 30 runs of 30 where it failed 4 of 20.

**UX drift:** none.

**Did the docs drift?** No behaviour the docs describe changed; this retro is the record. The
branch and worktree go with the merge.

**Change**

- An effect that navigates once on a condition clears the condition when it lands: Home stays
  drawn through a page change, so any of its dependencies changing can run it again.

# Retro: the long-frame helper's stall test keeps its own work small (#537)

## What changed

`e2e/long-frame-phone.spec.ts` checks the helper's rule from #481: a frame long only because the
runner took the CPU away blocks nothing. Its task spun without a break until the first hold, so
when a busy runner was about 150 ms late to that hold (PR #525's CI), the spin itself was 150 ms
of real work and the frame counted as 101 ms blocking. The task now spins in 20 ms turns, each
its own task, started by a message so no 4 ms timer gap lets a hold land between turns. The test
also waits 200 ms before the first hold, as a late runner does, so the case is tried every run.

**What went well:** a deliberate 200 ms delay made the flake fail every time (148 ms), so the Red
was real; the fix then passed 44 runs, 24 of them four at a time.

**What went badly:** the first fix yielded with `setTimeout`, and nested timers wait 4 ms, so one
run in ten had its holds land between turns; a message yields at once.

**UX drift:** none; test code only.

**Way through:** no Storyboard moves.

**Did the docs drift?** No doc describes this test's inside. The branch and worktree go with the
merge.

**Change**

- A test of timing that waits on the runner gives the runner's lateness a fixed, generous value
  in the test, rather than hoping the runner is quick.

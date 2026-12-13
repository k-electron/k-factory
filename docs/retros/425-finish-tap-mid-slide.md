# Retro: issue 425, Finish at Retro sometimes asked nothing on CI (this PR)

**Went well**

- The leads in the issue (tmux reading every Session stopped, a dead stand-in, an unreachable
  Host) were all about the state at the tap. Logging the pointer events in failing runs showed
  the tap itself never reached the Route: the press landed on the Finish Route and the release,
  13 ms later, landed 9 px lower on the Routes group while the sheet's slide was still running.
  Chromium sends that click to the group, so no Route ran and the question never came. All
  three leads were ruled out at once: the Route's handler never fired.
- Once the cause was seen, a deterministic test followed: hold the sheet's entrance part way
  up, as a late frame does, and let it run on at the press. Red 10 of 10 on the phone project.

**Went badly**

- The first loop was the real suite under load: about one failure in 600 runs, hours of runner
  time, and two 1500-run loops were left holding both local test slots when the first agent's
  session ended. Instrumenting one failing run told more than all the repeats.
- Playwright's stable check is not a guarantee on a starved runner: it can read a control as
  still in the frame before the sheet moves it.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: see the PR's Review section; nothing hard.
- Spec: both criteria met: the cause is found and fixed in the test, no test loosened or
  retried; `routes.spec.ts` passes `--repeat-each=20` on the phone project (120 of 120).

**UX drift:** none. The product was right: on a phone a tap is one gesture at the finger's
lift, so a sheet moving under a held mouse button is the test's mouse, not the Owner's thumb.

**Way through:** no change.

**Did the docs drift?** The design language's rule 11 now says how an e2e taps in a sheet that
has just opened. Other specs that open a sheet and tap a Route at once (drag, flow-picker,
host-actions, routes-settings) share the exposure; `untilSheetRests` is there for them. The
branch and worktree go with the merge.

**Change**

- For a flake that won't reproduce, log the input events and the target's box in the failing
  run before looping the suite for a higher rate.

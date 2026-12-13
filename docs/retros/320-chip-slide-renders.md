# Retro: issues 315 and 319, two browser checks red on every GitHub CI run of `main` (this PR)

**Went well**

- Slowing every animation to a tenth of its speed (`Animation.setPlaybackRate` over CDP) turned
  the chip-slide flake into a failure every time: with the line's Stops still rising when the
  Move lands, each render after it restarted the chip's slide from mid-flight. The new check
  holds that case, and it is a product fix, not a test change.
- Run alone, the two checks reproduced in under a minute locally (2 of 5 for the chip slide),
  where waiting on GitHub runs had taken hours.

**Went badly**

- Both checks were red on every `main` run since the visual flair merged (135d4e8), and each red
  run was taken as a flake on the PR in hand instead of a fault on `main`. A check red on `main`
  stops every PR; it comes first.
- The pre-push hook ran the whole browser suite before this push (9 minutes), so "pushing" meant
  minutes before anything reached GitHub. Issue 310 cuts the hook to lint, typecheck and unit;
  issue 312 to what a change can affect.

**UX drift:** none; a chip carried by a Move slides once, as the design language already says.

**Change**

- When `main`'s CI goes red, the next work is that fix, off `main`, before any other PR waits on
  its gate.

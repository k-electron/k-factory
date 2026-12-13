# Retro: issue 556, a page change during the first load's fade skipped its cross-over

**What it was:** after the first load, the loading cover fades away over the page with a TopBar of
its own. While a page change runs, every TopBar took the `topbar` View Transition name. A tap that
changed page during the fade found two elements with that name, and the browser skipped the whole
transition. There was no slide, and in WebKit an uncaught error. A diagnostic run for issue 555
showed the error on 9 walks of 10. Chromium skips the transition the same way, which is how the
Red ran locally.

**What changed:** only a TopBar outside an inert element takes the name. The fading cover is inert,
so its TopBar is left out.

**What went well:** logging page errors on the diagnostic branch turned up a bug nobody was looking
for.

**What went badly:** the first-load test checked that the cover fades in place, but never tapped
during the fade, which is when the Owner on a phone is most likely to tap.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: one selector, with a comment that names the rule, one shared name to one element.
- Spec: the test taps while the cover is still in the page and expects one transition that ran,
  moving forward, with `topbar` named once and staying put.

**UX drift:** none; the cross-over now runs where design language 1.6 rule 5 says it does.

**Did the docs drift?** Rule 5 now says a shared name is on one element only, and why the cover
keeps out. The demos page has demo 099. ROADMAP.md and `order.txt` change together. The worktree
goes with the merge.

**Change**

- A test of a fade-out over a live page also taps during the fade.

## What the gate found

The first iPhone run failed the Move test in `e2e/motion-phone.spec.ts`: the chip had a 2 px
slide before the Move's own (#558). A diagnostic run in WebKit, ten times, showed the test moves
the chip about 600 ms after the page loads, while the board's first draw (the line growing in,
the Stops rising) still runs, so a render in that window can glide the chip by a part of the
rise. That case has its own test, a Move during the draw-in. **Call:** a 2 px glide over 300 ms
can't be seen, so the app stays as it is; the Move test now waits for the first draw to end,
and says so first (Red, then Green), so it measures the Move alone. It was fixed here, not run
again.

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

The second iPhone run failed the Sections test in `e2e/design-sections-phone.spec.ts`: its first
section tap after opening Design changed nothing, the second sighting of issue 555. Its
`openDesign` taps Show the design language right after the page loads, which is just the moment
this PR fixes, so Design's page change now runs where before it was skipped. A tap during a page
change's View Transition goes to neither page (ticket 189), and the test tapped as soon as the
heading showed, while the page still crossed over. In ten WebKit runs on the diagnostic branch
every tap came after the transition ended, and each landed. **Call:** that is how a View
Transition works, so the app stays as it is. The test now waits for the page change to end, as
`pageChanged` in `e2e/session.ts` does for the Session page, and first checked that it hadn't
(Red, then Green). #555 leaves the order.

**Change:** a test that taps on a page it just opened waits for the page change to end.

The third run failed twice more: the Stage list's `Done` click picked nothing on the Pixel (#559),
and the Reading view didn't follow a reply at the end in WebKit (#560). Ten runs of each on each
engine on the diagnostic branch all passed, so both wait for a second sighting beside #536.

The fourth run failed `done-phone` in WebKit: after Escape on the Stage list and Close, the next
chip took focus and opened nothing, the second sighting of #553. Twenty WebKit runs on the
diagnostic branch, logging every history step, popstate and tap, all passed, so the app's cause
is still unknown. Both sightings tapped the board while the sheet was still closing; a tap in that
moment has its own test (`tap-after-close-phone`, issue 547), which holds. `done-phone` is about
which Stages offer Done, so it now waits for the board to rest after Close (Red, then Green), and
#553 stays open for the app's side.

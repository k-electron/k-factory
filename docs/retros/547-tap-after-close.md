# Retro: a tap just after a sheet closes is no longer undone by its late Back (#547, #545, #522)

## What changed

Closing an Idea's sheet goes Back, and a browser tells that Back's popstate a moment after
`history.back()`, WebKit's later than Chromium's. A tap in that moment (the next chip) pushed the
new sheet's address, and the late Back then took the page back past it: the board showed with no
sheet, which is what `done-phone.spec.ts` hit on the iPhone. The same race let a second close of
one sheet go Back twice, off the board. Now `web/src/route.ts` marks the app's own Back as on its
way until its popstate lands, and every step the app takes meanwhile (opening a sheet, a replace,
Up, a close, a Dialog's step) waits for it. A Back that never lands holds them no longer than a
second.

The folded Children test (#545) read Children's box and the Title's box one after the other while
the reloaded sheet still slid up, so on a busy runner the two reads came from different frames. It
now waits for the sheet to rest, and says first that nothing in the sheet still moves.

The reduced-motion Staggered list test (#522) read the live animations after the list showed; a
200 ms fade that had already ended on a busy runner left none to read (seen on the Pixel, then on
the iPhone in this PR's own run). Entrances are now kept as each starts, from the page's load, and
the test reads 300 ms late on purpose, as the runner did.

CI now prints each failed browser test's error context into its job's log
(`scripts/print-failures.sh`), since the run's artifacts can't be read from the build box: the
next WebKit-only failure (#536, #538, #540, #542) comes with the page as it stood.

**Calls:** #547 is the app's, not the test's: the race loses a real tap, and a slow phone widens
it. It is relabelled a bug. The fix waits rather than cancels: the Back the Owner asked for still
lands, then the tap. The one-second cap is my call: a Back past the first entry is never told, and
a tap must not wait for good.

**Order:** #547 and #545 rank first and second, in flight here, and #522 moves up to third, fixed here too; #546 waits for a second sighting,
after the other two flakes before the handoff. #535 and #539 leave the order, closed.

**What went well:** a Close and a chip clicked in one task reproduce the race on every engine, so
the Red is deterministic in Chromium too; a one-line probe of the sheet's position after reload
showed the slide, not the sections' rise, was what moved between the two reads.

**What went badly:** this PR's own iPhone run failed on #522, a known flake; it was fixed here
(Red, then Green) rather than run again. My first Red for #545 stretched the animations and still passed: two reads a
few milliseconds apart in a slow slide barely differ. Asking "is anything still moving?" was the
deterministic question.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the wrap repeats at each exported step of `route.ts`; kept, since each export reads
  history and must wait (a judgement call, not a smell to extract further). Comments say "issue
  547", never a bare number with a hash. No hex, no new component.
- Spec: #547's done-when (cause found, fixed in the app, the iPhone test passes) and #545's (wait
  for the sheet to settle) are met; `done-phone.spec.ts` is unchanged and still runs in WebKit.

**UX drift:** none; a tap that was lost now lands.

**Did the docs drift?** Design language 3.1 says a step waits for the app's own Back; CONTRIBUTING
names the failure printout. ROADMAP.md and `order.txt` change together.

**Change**

- A history step the app starts lands before the next one is taken.

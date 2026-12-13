# Retro: issue 540, the Idea sheet's top edge in WebKit

**What it was:** one iPhone run (PR 511) read the Idea sheet's top edge at 502 px a frame after
58 px, and the test was kept to Chromium. Twelve runs in WebKit since (two diagnostic runs, six
rounds each, every sample logged) all slid up and held still. One sighting can't tell a sheet that
jumps (the app's) from a stray sample (the test's).

**What changed:** the test runs on the iPhone again, and its failure now prints every sample: the
top, which sheet element was read, and when. It also fails if a sample reads a second sheet element,
a sheet drawn again, which a jump like 58 to 502 would most likely be. The check is as strict as
before. The issue waits for a second sighting, ranked beside issue 536.

**What went well:** the diagnostic branch read the WebKit samples without touching main.

**What went badly:** the first test said only "expected 502 to be at most 58.5", which is why one
sighting gave nothing to go on.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: one message names every sample; the loops became one list of what went wrong,
  which reads as the rule it checks. No smell added.
- Spec: up, never past its rest, then still, the same three rules as before, plus one sheet element.

**UX drift:** none; the app is unchanged.

**Did the docs drift?** No guide covers the test. ROADMAP.md and `order.txt` change together; issue
542 leaves them, closed by PR 549.

**Change**

- A check of motion over time prints its samples when it fails, so one sighting can be read.

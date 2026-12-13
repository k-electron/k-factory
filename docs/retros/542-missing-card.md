# Retro: the Missing Workspace test reads Home's Workspace card (#542)

## What changed

`e2e/workspace-picture-phone.spec.ts` took Home's cards as every list item in `main`. Home
leads with what needs the Owner (ticket 452), and a Grill Session that ends once its folder is
gone puts an "Exited" row there, a list item above the Workspace card. When that Session had
ended before Home drew, the test's "first card" was the row, with no Missing Badge. WebKit on
GitHub's runner hit it once; Chromium here hit it in 2 of 6 runs once the test ran in a loop.
The test now kills the Session after the folder goes, so the row shows every run, and its
`cards` are Home's `[data-slot=workspace-card]`, as other specs read them. It runs on the iPhone
again, untagged.

**Calls:** the test's, not the app's: Home showing the ended Session above the card is ticket
452's design. #542 is retitled from "Flaky in WebKit" to say what it was. #536 waits for a second
sighting with the error context CI now prints (#548): its one failure named no Playwright step,
so the 30 s went into a harness wait (the test server's API or tmux), and nothing can be written
test-first yet. It moves after #546.

**Order:** #547, #545 and #522 leave the order, closed by #548. #542 ranks first, in flight here;
#538 and #540 follow, then #259.

**What went well:** a throwaway branch that ran the three WebKit-tagged tests six times each, with
their state logged, reproduced #542 in Chromium on its first local push, and the log named the
row that stood where the card was.

**What went badly:** my first Red waited for the Session to end on its own, which it does only
when it starts after the folder is gone: a race of its own. Killing the stand-in made it certain.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the locator matches `since-last-look-phone.spec.ts`'s; the kill and the wait follow
  `notice-anatomy-phone.spec.ts`. No smell added.
- Spec: the test passes untagged, in the phone project over 18 runs here; the iphone project
  runs it on GitHub.

**What the gate found:** the first iphone run failed elsewhere, on the Design page's ripple: it
read no running ripple on the read straight after the page showed again, where Chromium reads one.
The ripple is back within a frame there too; the test now waits up to 500 ms for it, as the
off-screen half of the same test already did. It can't fail in Chromium, so its Red is that run.

**UX drift:** none; the app is unchanged.

**Did the docs drift?** No guide covers the test. ROADMAP.md and `order.txt` change together.

**Change**

- A test reads the element it means by its own slot or role, never "the first list item" of a
  page that lists more than one kind of thing.

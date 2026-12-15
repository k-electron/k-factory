# Retro: ticket 639, Go to latest stood over the note above the field on an iPhone (this PR)

**Went well**

- The cause wasn't WebKit at all but width. The note "What you typed in the Terminal view will
  join this message." measures 379 px in Geist at 14 px; an iPhone 14 leaves it 366 px, a Pixel 7
  388 px. On the iPhone it wrapped to two lines, 20 px taller than the one-line room kept for it,
  so Go to latest, 12 px above the room, stood 7 px over the note.
- That made it testable in Chromium: a 360 px phone shows the same wrap, so the Red tests run
  here and on CI's Pixel and iPhone runs alike.

**Went badly**

- The design language says a field note keeps to one line, but no test held it at a narrow
  width; both phones we test on are wider than many real ones.
- WebKit's system libraries couldn't be installed on the build box, so the iPhone run itself
  could only be checked on CI.
- The first Green run failed once: the new test swiped up before the conversation had drawn to
  its end, so following the end undid the swipe. It now waits for the last turn first.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: none.
- Spec: both long notes now fit 336 px (360 px less the column's padding); the other two were
  already short.

**Findings that affect real use:** fixed here; on a phone under about 400 px the note covered the
conversation's last line and sat under Go to latest.

**Did the UX drift?** Yes, and fixed: the one-line rule now has a test on a 360 px phone.

**Did the docs drift?** The guide and Storyboard 11 quote the new words. The branch and worktree
go with the merge.

**Change**

- A field note's words are checked to fit one line on a 360 px phone.

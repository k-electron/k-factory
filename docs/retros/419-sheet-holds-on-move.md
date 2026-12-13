# Retro: ticket 419, a Move from the Idea's sheet redrew the sheet before the page left it (this PR)

**Went well**

- The Storyboard 4 walk (ticket 289) found it on its first day: a layout shift of 0.35 on the
  move from the sheet to the Session, in about one run in ten. The shift's sources (the Stage,
  Title, Notes and Issue fields, 72 px up) named the cause at once: the sheet drawing the moved
  Idea's Routes while still on screen.
- Holding the Move's answer until the changes stream had brought the moved Idea made the race
  certain, so the Red test fails every run instead of one in ten.

**Went badly**

- The race was there since Moves landed in their Session (ticket 189); nothing measured layout
  around the move from the sheet until a walk did. It was filed and fixed on its own rather than
  left to flake the walk's CI.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the hold wraps the sheet's one `useFailureAt` card, so Routes, Start and the Stage
  picker all hold without each learning about it; no repeated code. It reads the address to tell
  a Move that left from one that didn't, without touching `route.ts` (another track's file).
- Spec: a failed Move releases the hold and keeps its Callout at the Route (tested); a Move that
  opens no Session releases it, so the sheet then shows the new Stage as before.

**UX drift:** none: the sheet now keeps §1.6 rule 5 (nothing on the leaving page moves).

**Way through:** Storyboards 4 and 6 unchanged; their walks hold the move every run.

**Did the docs drift?** No: design language §1.6 already says this; the code now does it. The
branch and worktree go with the merge.

**Change**

- A control that both changes the state and leaves the page holds what it shows until the page
  has left, whichever comes back first.

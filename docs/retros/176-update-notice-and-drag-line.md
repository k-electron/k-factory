# Retro: issue 176, a failed Update shows on Home, and the Idea queue says how to drag (this PR)

A direct item from the UX audit (#169), built to Storyboards 1, 6, 7, 9 and 17.

**Went well**

- Of the three asks, one was already done: ticket 474 had put GitHub trouble in the attention
  colour, with `warnings-attention-phone.spec.ts` holding it. Checking first kept the change to
  the two parts still missing.
- The Storyboards had the details the issue lacked: Storyboard 17 asks for the danger colour and
  `role="alert"` where the issue said "warning", and names the button, See the Update. The PR
  follows the Storyboard, the newer of the two.
- A danger tone on `PageNotice` gave the notice the same band, motion and outranking as every
  other page notice, so nothing about it is hand-drawn.

**Went badly**

- The first neighbour run passed the whole `e2e/` folder by mistake (a trailing path in the spec
  list) and was stopped; the rerun took the 30 neighbour specs only.
- The docs' board screenshots moved down by the drag line, as expected, and had to be redrawn.
- CI caught one test the neighbour run had passed before main was merged in: after #513's fold
  of empty Flows, the drag line pushed the Diagnose stop into the band where a held chip
  scrolls the board, at the test's 1200 px window. The window is now 1300 px; what it checks is
  unchanged. A long-frame check (ticket 481's) also failed once on CI and passed three times here,
  on code this PR doesn't touch.

**What review found** (a self-review of the diff)

- Kept: Home reads the version on its own draw and again when the page comes back into view, as a
  phone may keep Home open across the hourly Update. A version that can't be read says nothing on
  Home; Settings says it.
- Kept: a failed Update outranks Limited on Home, since it needs the Owner and Limited goes by
  itself; the design language now says so.
- Noted and dropped: the drag line shows on every board with a queued chip, for good. Hiding it
  once the Owner has dragged would save one muted line for someone who already knows; it changes
  nothing they do.
- Until Settings has its k-factory tab (#359), See the Update lands on Settings' one page and
  glides to the Version.

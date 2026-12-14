# Retro: ticket 175, controls sized for the thumb, by pointer (this PR)

**Went well**

- One measuring helper in the phone e2e finds every visible control under 44 px tall (32 px
  inside a row marked dense) or under 24 px wide, on Home, the board, an Idea's sheet, a
  Session's page and Settings. It named each miss by its label, so the fixes were a list.
- Most of the change sits in the shared shadcn parts (Button, Input, Select, Toggle and the
  Dialog, Sheet and Drawer Close), each taking a `pointer-coarse:` size, so a fine pointer keeps
  today's sizes and every screen gains at once.
- The key rows now follow `(pointer: coarse)` instead of width; a tablet-sized e2e with touch
  shows them.

**Went badly**

- The first full run had 25 failures. Nineteen were the docs screenshots, which change with
  the sizes and were made again; the rest were two Flow tab tests. A taller tab didn't fit the
  tab list's fixed 36 px, and a test found the glow through the pill's parent, which the Done
  fold's new wrapper changed. The list is 50 px on a coarse pointer, and the test finds the glow
  from the pill's section.
- The mouse test in the tablet spec ran in the phone project too, which has no mouse; it is
  skipped there.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: see the PR's Review section.
- Spec: the ticket asks that Add Idea sit under its list. It already did, since ticket 259; a
  phone e2e now pins it below the queue's chips.

**UX drift:** two calls, recorded in the Storyboards. A Ticket's number is the 44 px target,
not the whole row. Terminal keys keep sharing the row's width: 44 px tall and wider than 24 px,
so the row still fits at 390 px (ticket 262).

**Way through:** no step changes.

**Did the docs drift?** The Storyboards' gap rows for this ticket are gone and their As built
sizes read 44 px on touch; the docs screenshots were made again.

**Change**

- Before changing a shared part's size, run the specs that measure layout around it (the Flow
  tabs here), not only the new spec.

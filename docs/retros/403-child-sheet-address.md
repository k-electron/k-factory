# Retro: issue 403, a Child Idea's sheet opens from its parent's at its own address (this PR)

**Went well**

- Ticket 455 had left one seam for this, `openInPlace` on the Idea sheet's place, so the change
  is one function: a pushed entry in place of a replaced one. Nothing in the sheet changed.
- Recover already counted its way back to the board with a yes or no ("opened from the board").
  A count of entries does it for a child, a child's child and Recover from either, so Close
  leaves the whole sheet in one step from any of them.
- The Red check failed where it should, at the first Back, and the neighbours (Recover, the
  Children, Up from a Session, Storyboards 8 and 12) passed unchanged once it was green.

**Went badly**

- A first local e2e run failed to launch a browser: the run had not used the repo's own
  browsers folder (`PLAYWRIGHT_BROWSERS_PATH=.runtime/ms-playwright`). `pnpm check:changed`
  sets it, and found the Red check failing as expected.
- The content's slide inside the sheet, which the ticket's words ask for, isn't built for Recover
  either; it went to its own ticket (468) rather than into this one.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the helper that builds an entry's mark was named like a predicate; renamed
  `markWithinSheet`. Entries saved under the old mark shape (`board: true`) now close by going up
  to the board, a step in the same place, so no migration.
- Spec: "From the parent's Session, Up and Back return there" was already true (ticket 400) and
  has its own check in `up-from-session-phone.spec.ts`; the slide is ticket 468.

**UX drift:** none. Design language §3.1 now names the child's sheet among the places and where
its Back and Close go.

**Way through:** no tap added. From a child's sheet, Back is one tap to its parent's sheet, where
before it skipped to the board.

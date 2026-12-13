# Retro: issue 475, Done has its own colour, and the current Idea is Selected (this PR)

Second ticket of #182, grilled with #183 in `docs/grills/2026-12-13-colour-and-components.md`
(questions 2, 5 and 6).

**Went well**

- Adding `--status-done` to the contrast test's markers checked it everywhere at once: as a mark
  at 3:1 and as words at 4.5:1 on every surface, against the Decor washes and the shades, and
  "never a shadow's hue". Primer's `fgColor-done` passed all of it in both Appearances, so no
  value had to be tuned.
- The Design page reads its roles from `designLanguage.ts`, so the Done role's token shows there
  with one word.

**Went badly**

- The current Idea is marked only in the Pipeline beside the terminal, which shows from 1024 px,
  so the "phone e2e" for it widens the phone's window to 1024 px rather than finding the chip on a
  phone's own board.
- A Tailwind ring is a `box-shadow`, so the test reads the ring's colour out of the shadow list.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: nothing hard. The Design page's icon table draws the ringed dot by hand beside the
  `LiveDot` it shows; kept, as the table draws every icon by hand.
- Spec: every criterion met. A merged PR has no mark in the UI yet (grill question 5), so nothing
  else turns Done.

**UX drift:** none left; design language §1.1 already named `status-done` and Selected.

**Way through:** no tap budget moves; no Storyboard listed these gaps.

**Did the docs drift?** The Design page's Done role now names its token; the docs screenshots
that show a done Ticket or a Finished ring are made again. The branch and worktree go with the
merge.

**Change**

- When a ticket names "phone e2e" for something only a wide screen shows, say in the ticket at
  grilling which width the test uses.

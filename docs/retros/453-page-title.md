# Retro: issue 453, the page title counts what needs the Owner, and a Session's TopBar shows its Waiting (this PR)

Second and last ticket of #172, grilled in `docs/grills/2026-12-13-waiting-rolls-up.md`
(questions 8 and 9). It closes #172.

**Went well**

- Ticket 452's `needsYouCount` was already there, so the title is one pure function of the route
  and the state (`web/src/pageTitle.ts`), set from `App`; a new page gets its title by being a
  route, and no page can forget it.
- Putting the mark beside the `h1`, not inside it, kept every heading's name the place's, so no
  walk or e2e that finds a Session page by its heading moved.

**Went badly**

- Nothing set a title before this, though design language 3.1 had named the format since the ux
  audit; ticket 398's retro had already dropped a check for it. A spec line with nothing behind
  it read as built for two days.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. Judgement calls kept: `App`'s `WAITING_TITLE` and `pageTitle`'s names
  overlap for Settings and Design but do different jobs (the first load's TopBar heading, where
  Home reads `k-factory`, against the title's Place, where it reads `Home`); `Skills setup` is
  written in `TerminalPage` and `pageTitle`, two callers, left rather than a constant for two.
- Spec: every criterion met. A Bell clears as its own page views it (glossary), so the TopBar
  mark shows Waiting in practice; design language 3.1 says so.

**UX drift:** none: the Place names follow principle 16 and are listed in 3.1 now.

**Way through:** no tap changes; Storyboards 1, 2 and 3's as built gain the title and the mark,
and their #172 Gaps rows close.

**Did the docs drift?** Design language 3.1 and 3.2, the guide's Check page, Storyboards 1 to 3
and the two `reading-waiting` screenshots (the mark after the title) change in this PR. The
branch and worktree go with the merge.

**Change**

- When the design language names a format for something no code sets, file the ticket that sets
  it in the same PR that finds the gap, rather than dropping the check.

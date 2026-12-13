# Retro: issue 341, an Idea's sheet scrolled sideways on a phone (this PR)

**Went well**

- The worst case from the issue and its comments (a carried-on Session, Waiting for you, at
  390 px) became one e2e check that measured 183 px too wide before the fix. The fix is three
  class changes and a moved `When` on shadcn's own Item and Badge: the title line wraps, the time
  is a caption under the title, and the buttons keep their place.

**Went badly**

- The docs' idea-sheet and routes pictures had been drawn from the bug: they passed the
  "not wider than the phone" check while their content ran 19 px into the sheet's right inset,
  because `scrollWidth` doesn't count a column that only grows into padding. The pictures are
  drawn again, and the new spec checks the History's insets match on both sides.

**What review found**

- Standards: the History's times break the design language's time rule (relative within a day);
  out of this ticket's scope, filed as issue 380. The new spec's helpers echo the docs spec's
  `moveTo` and `openSheet`; kept apart, since each spec seeds its own Ideas.
- Spec: nothing missing; the Waiting row from the issue's comment is the first case.

**UX drift:** a rule the docs didn't have: how a row with buttons gives way on a phone. The design
language now says it (§2.4, after the table).

**Way through:** no step added or tap more; the gap rows for 341 leave Storyboards 2, 4, 5, 6, 9,
11 and 13, and step 2's "As built" says the sheet fits.

**Did the docs drift?** Yes before this PR: three pictures showed the spill. They are redrawn, and
the branch and worktree go with the merge.

**Change**

- A check that something fits a phone compares insets as well as `scrollWidth`, so a column
  growing into padding counts as too wide.

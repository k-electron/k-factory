# Retro: issue 398, the Design page's index scrolled inside the page, Light and Dark cut, and Settings had no subtitle (this PR)

**Went well**

- The three gaps came from one Storyboard (18), so each had its as-designed cell to test
  against; four phone tests went red for the right reason before any code moved.
- The pieces were already in the repo: `useGlide` (ticket 188) slides the parts below a
  shortened index, and `crossFadePage` sits beside `changePage` in `pageTransition.ts`, styled
  by the same View Transition rules.

**Went badly**

- The issue's "As designed" said a filter shortens the index, while the old filter test held
  that it moves nothing below (1.6, rule 3). Rules 3 and 4 settle it: the parts below glide up
  by FLIP, so nothing jumps and the browser counts no shift. The old test now checks that.
- The issue said Settings' page title "stays `Settings · k-factory`"; no page sets a title of
  its own today (it is always "k-factory"). The check was dropped from the test; #172 already
  owns the page title.
- Two docs screenshots (Settings and the Stage editor, light) changed with the subtitle and
  were made again with `pnpm docs:screenshots`.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: none hard. `crossFadePage` and `changePage` share their no-View-Transition guard,
  three lines, left as is rather than a helper for two callers.
- Spec: all criteria met except the browser title line, which describes a feature not built
  (#172). The cross-fade covers reduced motion (a fade at `close`), as asked.

**UX drift:** none: the index keeps 2.4, a theme switch keeps 1.6 rule 6, and Settings' TopBar
keeps 3.1 and principle 16.

**Way through:** Storyboard 18 drops three gaps; its walk keeps its 3-tap budget.

**Did the docs drift?** Design language 3.1 now says the index flows with the page and Light and
Dark cross-fade; Storyboard 18's as-built cells and the two screenshots follow. The branch and
worktree go with the merge.

**Change**

- When an issue's design shortens or grows something above other content, it names how the
  content below moves (1.6, rule 4), so the test isn't left to choose.

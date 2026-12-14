# Retro: ticket 373, a control's edge reads at 3:1 on every shade, light and dark (this PR)

**Went well**

- The ticket had measured every candidate on every shade before it went to the Owner, so the
  decision was one line and the build was a token, its Tailwind name and six class swaps in the
  vendored controls.
- Splitting the edge from shadcn's `input` kept the dark fill as it was, so the placeholder's
  4.5:1 on a control's fill never moved; the test checks it anyway, on each ground.

**Went badly**

- The Design page's own test caught that the new token had no colour role; it is Neutral now,
  beside `border` and `input`, so the Design page shows it.
- The ticket waited a day for the Owner's call, which was right: a value
  outside Primer, or 2.81:1 accepted, was not the agent's to pick.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the dark value's comment first named a Primer scale step it couldn't vouch for; it
  now says what it is, the next step of the neutral scale, as `fgColor-muted`.
- Spec: every acceptance criterion has its check: 3:1 on the page, `shade-inset`, `shade-band`
  and `shade-raised` in both Appearances; text 4.5:1 on the fill; docs screenshots made again.

**UX drift:** none. The outline Button keeps `border`: its words show what it is, so its edge
isn't the only sign of the control (WCAG 1.4.11), and §1.5's rule is about a control's edge.

**Way through:** no step changes.

**Did the docs drift?** Design language 1.5 names the token and its values; fourteen docs
screenshots are made again. The branch and worktree go with the merge.

**Change**

- A shadcn token that does two jobs (edge and fill) gets split before either job's rule changes,
  so a fix for one can't break the other.

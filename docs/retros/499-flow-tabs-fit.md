# Retro: issues 499 and 500, Flow tabs that fit and empty Flows that fold (this PR)

The two tickets of #258, grilled in `docs/grills/2026-12-13-flow-tabs-fit.md`.

**Went well**

- Storyboard 1 step 2 already drew the as-designed tab row ("Tabs that fit the width, the rest
  under a DropdownMenu `More`"), and #172's grill had promised the `1 Waiting` words keep their
  tab, so the grill only settled the order, the overflow and the wide screen.
- One pure function (`flowTabs`) decides which Flows keep a tab from measured widths, so the
  priority rules are unit tests, and the component only measures.
- The existing e2e suite caught every place that tapped an empty Flow's tab: a `showFlow`
  helper goes through More where a Flow has no tab.

**Went badly**

- The first Green wrote the tests' expectations from the ticket's sketch, not a measurement:
  `More` with its word cost the third Flow its tab on a Pixel 7 (388 px of row; Grill, Wayfinder
  and Decide take 315), and four Flows with work never fit. More became the icon alone, the tabs
  a touch tighter, and the tests assert what fits.
- Storyboard 8's walk failed on layout shift: a new decision gave Decide a tab under the sheet,
  pushing More along. More now holds the row's end. The empty-Flows fold first jumped as the
  Idea queue grew on a wide screen, until it joined the board's glides (`data-glide`).
- Main moved twice under the branch; an early `git diff origin/main` showed another track's
  change as this one's. Review reads `git diff --merge-base origin/main`.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: a doc comment wrapped short and `tabLine` called twice per row; both fixed. Smell
  left (Duplicated Code, judgement): the Empty Flows trigger repeats the Progress fold's shape
  (chevron, name, count); two uses, different counts and places, not yet worth a component.
- Spec: every criterion met. Two calls differ from the ticket's sketch and are flagged: tabs
  keep the board's order (need and count pick who keeps a tab, never reorder it), and More is
  the `Ellipsis` icon alone.

**UX drift:** none left: the design language's guide row for tabs that outgrow the width now
says what the board does, and 3.8 records the order, the priority and More's place.

**Way through:** Storyboard 1's budget is unchanged (3 taps); every Flow with work is now in
view on the board without a sideways scroll, and its Gaps row for #258 is gone.

**Did the docs drift?** Design language 2, 2.1, 3.8 and 3.9, the guide's Steer and Check pages,
Storyboard 1, and six docs screenshots change in this PR. The branch and worktree go with the
merge.

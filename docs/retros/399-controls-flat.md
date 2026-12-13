# Retro: issue 399, controls stood on shadcn's own shadow, outside the elevation tokens (this PR)

**Went well**

- The scan in `test/theme.test.ts` already knew every Tailwind shadow; reaching `components/ui/`
  was one filter removed, and it listed all ten vendored lines at once, the Card and the active
  Tab's `shadow-sm` with the controls' `shadow-xs`.
- The e2e reads the computed box-shadow of the Design page's own Sections Button and Filter
  field in Light and Dark, through the page's own switch, so it holds what the Owner sees.

**Went badly**

- Ticket 283 drew the tokens and banned Tailwind's shadows everywhere but `components/ui/`,
  so the controls kept shadcn's default depth for a day; the outside review of Storyboard 18
  caught it in its light pictures, not a test.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: a design-language line ran past the wrap width and Storyboard 18's edited cell
  broke its table's padding; both fixed. ADR 0048 still says "nothing outside `components/ui/`":
  an ADR records the decision as taken, so the living rule changed in the design language.
- Spec: every criterion met. The Card and the Tab are in scope ("any shadow outside 1.5's
  tokens"): the Card rests at `shadow-resting`, its level in 1.5's table, and the active Tab
  keeps its face, since elevation never marks selection.

**UX drift:** none: controls now keep 1.5's Edges rule, and Home's cards rest at their token.

**Way through:** Storyboard 18 drops the #399 gap; its walk is unchanged.

**Did the docs drift?** Design language 1.5 now says the rule reaches `components/ui/` and that a
control stands flat. The branch and worktree go with the merge.

**Change**

- A rule that bans a class in our own code says in the same PR whether vendored code keeps it,
  and the scan covers both or names why not.

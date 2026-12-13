# Retro: issue 478, every notice has an icon and a title, and is polite unless work failed (this PR)

A ticket of #183, grilled with #182 in `docs/grills/2026-12-13-colour-and-components.md`
(questions 11 and 12), after #474 set the danger Alerts' roles.

**Went well**

- Turning the Alert's default role to `status` made the rule hold by itself: every danger Alert
  already said `role="alert"` (#474's test), so only the polite ones changed, and a new notice
  is polite unless someone says otherwise.
- The anatomy check is a source scan over every Alert and every page notice; a page notice whose
  body is one component of its file (the Host notice's words) is checked through that component.

**Went badly**

- Two e2e read the "Waits on" notice as an alert; they encoded the old default, not a rule. #474's
  retro said to grep for roles near a notice that changes, and that caught them before the run.
- Making the lost-conversation notice an icon, a title and words left no room for the X inside
  its words' row, so the X sits at the notice's top right corner, the notice padded to keep the
  words clear of it.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: nothing hard. Judgement call kept: the Reading view's notices all take
  `CircleAlert`; "didn't load" could be a danger notice as a failed read, but the grill only gave
  it an icon, so its colour waits for a ticket that asks.
- Spec: every criterion met. The Not applied note gains a title ("A change wasn't applied", or
  the count), keeping its `Dismiss` text, which #363 replaces (grill question 12).

**UX drift:** none left; design language §3.2 now says the default role and the one anatomy.

**Way through:** no tap budget moves; no Storyboard listed these gaps.

**Did the docs drift?** Design language §3.2 changes here. No docs screenshot shows these
notices. The branch and worktree go with the merge.

**Change**

- When a vendored component's default changes, run every e2e that names its role, not only the
  ticket's own.

# Retro: issue 437, page notices are flat bands under the TopBar (this PR)

**Went well**

- Every notice in the TopBar's slot (the Host notice, Limited, the offer to set up Matt's skills)
  is one component, `PageNotice`, so one change to it and one to the slot drew all three as the
  band design language 1.5 and 3.10 describe.
- The room `PageMain` keeps under the notices (ticket 227) already kept the Flow tabs whole
  under the offer once it spanned the page, on a short board and a long one.

**Went badly**

- Dropping the inset box's `self-start` made the notices stretch to their shared grid cell's
  height, so the offer, coming back as the Host notice went, grew to the Host notice's height and
  its words moved 26 px. `skills-setup-phone`'s layout-shift check caught it; a PerformanceObserver
  naming the shifted element found the cause. `self-start` stays, on the band too.
- The guide's host-lost picture changed, caught by the docs screenshot spec before the push.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations; no shadow or shade on the band, its border at 3:1 as before.
  Judgement call kept: `band` is a boolean prop with two real callers, the slot's notices and
  Waiting's over the Reading view, which 3.2 places over the view rather than under the TopBar.
- Spec: the band, the Flow tabs under it and the Host notice's band have phone specs; Limited
  is the same component and the notice-room specs pass. Not in scope: the Session page's own end
  notices (Exited, Stopped, a lost conversation) are inset Alerts in the page's flow, not
  `PageNotice`; they belong to the Session page's Storyboard and its tickets.

**UX drift:** a shape the docs held and shadcn's Alert didn't, held now by the e2e.

**Way through:** no change; Storyboards 14 and 15 walk as before, the offer no longer covering
the Flow tabs.

**Did the docs drift?** Storyboards 14 and 15's as built and Gaps follow; the guide's host-lost
picture is made again. The branch and worktree go with the merge.

**Change**

- When a change takes a class off a shared component, check what the class did in each place
  it sits (here a grid cell shared by two notices), not only the look being changed.

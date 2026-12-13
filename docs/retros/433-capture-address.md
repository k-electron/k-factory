# Retro: ticket 433, the `/capture` bookmark (this PR)

**Went well**

- The grill's call held: `/capture` already reads as Home, so the bookmark needed one effect on
  Home's first draw and no change to `route.ts` or its tests; the step mechanism gives Done, Back
  and a reload their behaviour for free.
- Storyboard 20's second walk, from the bookmark, passed at its budget (1 tap) on its first green
  run.

**Went badly**

- The first spec asserted Home's heading while the capture was up; a modal Dialog hides what is
  under it from the accessibility tree, so the check could never pass. It now looks once Done has
  closed the capture.
- Branched from #432 before it merged, so this PR waited on #432's gate, which failed on a shift
  the first Workspace caused there.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the bookmark's address was exported but used in one place; it is module-private now.
  The once-on-landing effect carries a lint ignore with its reason.
- Spec: the Empty branch (no Workspace: Home's first run, no capture, `/` in the address) and the
  reload are both tested; the design language's address list names `/capture`.

**UX drift:** none beyond #432's (`+ Workspace` stays in Home's TopBar until #260).

**Way through:** Storyboard 20's bookmark way is built and walked; its Gaps keep #434 and #260.

**Did the docs drift?** The design language's addresses, the guide's Capture page and Storyboard
20's status, gaps and walk change in this PR. The branch and worktree go with the merge.

**Change**

- Assert what sits under a modal Dialog only once it has closed, or with a locator that doesn't go
  through the accessibility tree.

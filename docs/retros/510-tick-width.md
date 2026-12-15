# Retro: ticket 510, the plan meter's ticks read under 3:1 in WebKit (this PR)

**Went well**

- The fix is one class: a 2 px tick, centred by a whole-pixel shift, covers its middle device
  pixel fully at 2.625x and at 3x, in either engine, so the contrast read no longer depends on
  where the line falls.

**Went badly**

- WebKit couldn't run on the build box, so the Red is the untagged test, which fails only on
  CI's iPhone run; the fix is checked there.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: none.
- Spec: the test runs untagged on both phones; the design language now says 2 px.

**Findings that affect real use:** fixed here; on an iPhone the 75% and 90% marks read faint.

**Did the UX drift?** No: the tick is a pixel bolder, as the design language now says.

**Did the docs drift?** Fixed: design language 3.12 said 1 px. The branch and worktree go with
the merge.

**Change**

- None.

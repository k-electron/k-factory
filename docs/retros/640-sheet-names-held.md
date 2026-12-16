# Retro: issue 640, a child's sheet slid back with no pane on its new side in WebKit (this PR)

**Went well**

- The sighting had become steady on the iPhone runs, and its shape pointed at the cause: the new
  side named only `sheet-title`, so the pane and Close had lost their names after the old side
  was captured, and only the title, named again in the update, kept one. The forward slide's
  end took its names off the same elements, and WebKit can end it after Back's slide has begun.
- Taking Back at once, while the forward slide still runs, gave the same new side in Chromium
  every time, so the fix was proved without a local WebKit.

**Went badly**

- The first triage said the slide between a parent's and a child's sheet hadn't changed, so it
  waited for a second sighting. The race was older than the PR it showed on.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: each change keeps a token for the names it set, and its end takes off only those it
  still holds. `changePage`'s shared name has the same shape; a newer page change names it in
  its own update, after the older one has been skipped, and no sighting points there, so it is
  left as it is.
- Spec: the test from the issue passes, and the new one asks for the pane and Close on both
  sides of a Back taken mid-slide.

**Findings that affect real use:** this one. On an iPhone, Back taken soon after opening a Child
Idea faded the content in place of sliding it back.

**Did the UX drift?** No. The slide is as the design language has it (1.6 rule 5).

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- None.

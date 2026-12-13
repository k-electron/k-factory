# Retro: issue 439, the Design page's icon table shows every row of design language 1.7 (this PR)

**Went well**

- The table's rows moved first, unchanged, into `ICON_ROWS` in `designLanguage.ts`, beside the
  page's other tables, each icon by its lucide name; the page draws each name from one map whose
  type keeps it complete. Then a unit test could read 1.7's table from the doc and hold the rows
  to it, as `design-specimen.test.ts` already does for the sections.
- The Red found more than the issue named: beside the git repo's folder and the drag handle, the
  page lacked Host unreachable, Skills setup and a page's Sections index, and kept an older order.

**Went badly**

- The rows had been copied by hand once, so each row the design language gained since (five of
  them) went unseen until an outside review read the page beside the doc.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations; the page still draws Waiting and Bell from the app's own
  attention icons, so it shows what the app draws. Judgement call kept: `ICON_OF` lists each icon
  once more by name, which the `Record<IconName, …>` type checks, rather than importing all of
  lucide.
- Spec: both criteria met, and the test is stricter than asked: it checks order and icons as
  well as each row's thing, as the As designed says.

**UX drift:** the specimen had drifted from the doc; a test now holds them together.

**Way through:** no change; Storyboard 18's walk passes and its #439 row goes.

**Did the docs drift?** Storyboard 18's Gaps follow; the Design page is the rest. The branch and
worktree go with the merge.

**Change**

- A specimen that copies a doc's table reads it from the doc in a test, from the day it is added.

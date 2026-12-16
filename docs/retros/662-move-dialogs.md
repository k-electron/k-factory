# Retro: issue 662, a Move beside the Reading view once left two dialogs open (this PR)

**Went well**

- k-bench's lesson from its #326 fit the symptom: a closing sheet stays in place until its
  slide ends, so a test that counts dialogs can see the one leaving. `toBeHidden` on two
  matches fails at the first look with a strict-mode error, and does not wait. The test now
  waits until no dialog is left, so a lasting second dialog still fails, after the wait.
- Issue 590, from the same spec, now prints what the open sheet said when no Session opens. A
  Move that fails shows its Callout in that text.

**Went badly**

- Neither failure showed here. Fifty runs of the 662 test on desktop, with four and ten
  workers, logged every dialog after Close and never saw two. So there is no Red, and 590
  stays open until the next sighting says why.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the wait is the count of dialogs in the accessibility tree, which leaves out
  hidden ones. No sleep and no retry.
- Spec: 662 asked why two dialogs were open. The test now waits that out. Which second dialog
  it was is unknown; the retro says so.

**Findings that affect real use:** none known. A sheet sliding away while the Session page
arrives is the expected look.

**Did the UX drift?** No.

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- None.

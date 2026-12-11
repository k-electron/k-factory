# Retro: #159, a parent's child count holds while a decision's Issue is on its way (PR #209)

**Went well**

- The flaky test pointed at a real bug: a sync that ran before a child's Issue was listed under its parent dropped that child from the count. A Red test with the stand-in GitHub failing `POST …/sub_issues` reproduced it every time.
- The Spec review asked for the case where the child's Issue can't open at all, which the first fix missed. A second Red test covers it.

**Went badly**

- The pre-push failed on `test/version.test.ts` because a push from the worktree runs the hook with `GIT_DIR` set. It was fixed at the root in `runningCommit`, but the same cause came back in #152's tests (below), so the fix was too narrow.
- The PR body first said 355 vitest tests; the run had 354. Corrected after posting.

**UX drift:** no. The change is in the sync; what the Owner sees is a count that no longer jumps.

**Change**

- The pre-push hook unsets `GIT_DIR` and its kin before the suite (done in #152's PR), and tests that run git pass `gitEnv()`. Evidence counts are copied from the log, not from memory.

This retro is in the first PR after the merge it covers (catch-up demos).

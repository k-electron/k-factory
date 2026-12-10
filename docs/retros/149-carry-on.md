# Retro: #149, a stopped Session says why and carries on (PR #158)

**Went well**

- The launcher records Claude Code's own exit status, so the page can say "Its exit code was 1" and not only that tmux saw the pane die.
- The review caught three real bugs before merge, each fixed with its own Red and Green: a killed resume fell back and hid the signal, two quick Carry ons both started a Session, and the old Session's ended alert stayed on the new Session's page.

**Went badly**

- All three bugs were in paths the first tests didn't touch: a signal, a double tap and a route change. The happy path was tested first and the edges only after the review.
- A flaky test on main (issue #159) failed the pre-push run twice, which cost reruns.

**Change**

- For recovery tickets, write the failure-path tests (signal, double tap, stale page) in the first Red, not after review. #150's first Red still missed a resume that ran and then failed; its review caught it, and the Red after it now covers it.

This retro is in #150's PR, the first one after the merge it covers.

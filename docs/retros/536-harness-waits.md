# Retro: issue 536, Compose's Send test ran out its time once on the iPhone (this PR)

**Went well**

- The sighting's log ruled out every Playwright step and the harness's `eventually`, which give
  up on their own. What was left were the harness's own calls, a fetch to the test server and
  `tmux send-keys`, and neither had a limit. Each now fails after 15 s, naming the call.
- k-bench's two hints were checked first: the Owner's message is pasted and Enter goes as a key
  of its own once the paste has ended (ADR 0006), so a late Enter can't join the paste; and the
  test waits for the Session's first line before it sends, so the Device's size has landed.

**Went badly**

- No Red test: the change is to the test harness, and the hang has been seen once, never here.
  The compose, reconnect and Storyboard 7 specs pass through the changed harness.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: one named limit for both kinds of call, and only a timeout is renamed; any other
  fetch error is passed on as it was.
- Spec: the issue asked to find which step hangs. The next hang names its call within 15 s,
  well inside the test's 30 s.

**Findings that affect real use:** none; the harness is test-only.

**Did the UX drift?** No.

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- None.

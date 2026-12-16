# Retro: issue 691, the reconnect test failed on every iPhone run (this PR)

**Went well**

- The failure's own numbers gave the cause. Retries come 0.5 s, 1.5 s and 3.5 s after the drop;
  the test waited a fixed 2.5 s and then wanted 600 ms with no reconnect, so the third retry
  could land in them. A timer retry isn't a wake, and once the network is back it connects.
  WebKit tells of each refused socket's close later, which moved that retry into the window.
- Waiting for the third refused retry leaves the next one 4 s off, so the 600 ms test the wake
  alone, in any engine, and the test has one sleep fewer.

**Went badly**

- No Red: the old test passes in Chromium, where the retries fall outside the window. The fix
  takes the timing out of it rather than reproducing it.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the count lives on the network switch the spec already uses, and the poll checks
  every 50 ms, so the window starts well inside the 4 s.
- Spec: the app's behaviour is unchanged and still asserted: no retry while hidden, at once on
  waking, keys once and in order.

**Findings that affect real use:** none; a sleeping phone pauses the timer retries, so this was
the test's.

**Did the UX drift?** No.

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- None.

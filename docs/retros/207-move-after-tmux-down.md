# Retro: issue 207, a Move right after tmux went down keeps the conversation (PR #219)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- The flaky test hid a real product race: a killed tmux server lives on while k-factory's own
  wait is its last client. Opening a Session now retries those two tmux errors for up to 5 s.
- A Red test failed 3 of 3; review added retry-limit tests with a stand-in tmux; the full suite
  then passed 10 runs in a row.

**Went badly**

- Other recovery tests still use fixed pauses; left as out of scope.

**UX drift:** none; server and tests.

**Did the docs drift?** Not recorded in the PR.

**Change**

- When a test flakes, look for the race in the product before changing the test.

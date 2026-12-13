# Retro: ticket 330, a database newer than the code is refused (this PR)

**Went well**

- The server's own start is tested as the Owner meets it: `main.ts` run as a process on a
  database marked with a newer schema, exit status and stderr checked. Before the fix it came up
  and served; the test's timeout was what ended it.

**Went badly**

- The first Green failed on the test's own setup: the server warns about an unset login on
  stderr first, so "the message is the first line" was the wrong check. Setting the login in the
  test's environment kept the check strict instead of loosening it.

**What review found**

- `k-factory recover` opens the Store too, and on a newer database prints a stack trace rather
  than the one line. Left: recover is for when the server is down for other reasons, and the
  message inside the trace is the same.

**UX drift:** none; no screen changes. The phone shows the Host as unreachable (ADR 0040).

**Did the docs drift?** No: docs/setup.md gains "When the data is newer than the code" with the
steps to put a Snapshot back, and ADR 0052 the rule. The branch and worktree go with the merge.

**Change**

- A test that runs a process sets every environment variable the program warns about, so its
  output holds only what the test is about.

# Retro: ticket 816, a carry-on test waits until the Owner's turn holds (this PR)

Direct route: a test fix the feature work missed.

**Went well**

- The failure text named the cause: the resumed Session showed the Prompt sent, so the server
  had last seen the Session at work. The product did what ADR 0068 says; the test killed Claude
  Code too early.

**Went badly**

- Retro 806 had already met this kind of race in the at-work test, which waits for the turn it
  needs; the Owner's-turn helper still waited on a line printed before the turn ended.

**Findings that affect real use:** none. A Session killed within one read of its reply ending
is carried on as if at work, which ADR 0068 accepts.

**Did the UX drift?** No.

**Did the docs drift?** No.

**Change**

- None beyond this: tests wait on what the server noted, after the event that sets it.

# Retro: ticket 392, keys typed after an iPhone sleeps aren't lost (this PR)

**Went well**

- The grill settled the protocol before any code: client pings, 3 s to answer, keys numbered
  and kept until acknowledged, the server dropping a key it took, binary frames for its own
  messages. Each answer became a test.
- Playwright's `routeWebSocket` gives the e2e a socket that stays open and passes nothing, the
  state iOS leaves one in, with no change to the app for testing. Both e2e tests failed on the
  code before the change and pass after it.

**Went badly**

- The e2e tests were written after the Green change, not before it. They were shown red by
  running them against the source as it stood at the Red commit.
- WebKit isn't installed on the build box, so the iPhone run of the new spec is seen only on
  GitHub, in a job that doesn't block a merge for now (#566).

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: closing a socket killed its tmux client straight after the last write, and a key
  could die in the pty unread; a test for it failed once in a full run. The client now stays
  250 ms after the socket's writes are done, and a failed write still kills it. The quiet-server
  check ran every 5 s, so a quiet server was asked after 5 to 10 s; it now checks every second.
  A key number that isn't a whole number from 1 is treated as no number.
- Spec: a ping as the page wakes and while it is visible; no answer in 3 s means reconnect; keys
  held until acknowledged, sent again in order, never twice; a unit test and a WebKit e2e; ADR
  0022's open point closed by ADR 0058. What the Owner sees while it reconnects is the
  Reconnecting badge design language 3.2 already gives; its timing is ticket 190's.

**UX drift:** none. The badge is unchanged; a dead socket now reaches it.

**Way through:** no step changes.

**Did the docs drift?** The user guide's answer page says waking the phone checks the
connection; ADR 0058 records the protocol and ADR 0022 points to it.

**Change**

- For a protocol change, write the e2e with the unit tests, before Green, so it is red on its
  own commit.

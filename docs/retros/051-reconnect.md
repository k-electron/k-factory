# Retro: #51, the terminal comes back after the phone sleeps (PR #120)

**Went well**

- k-bench's history named the hard cases up front: retrying while the page is hidden, and the first redraw flashing an empty screen.
- The e2e test that drops the socket under load found a real server bug: keys sent the moment a socket opened were dropped or mangled before tmux attached.

**Went badly**

- The first green reset the backoff when a socket opened, not when it drew: a Host that accepts and closes at once would have been retried every half second. Review caught it, not a test.
- `online` retried while the page was hidden, the exact regression k-bench had fixed. The grill read k-bench's reconnect but not its follow-up fixes.

**Change**

- When porting from k-bench, read the follow-up commits that touch the same files, not only the commit the issue names.

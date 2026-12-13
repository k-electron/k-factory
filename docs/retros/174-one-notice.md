# Retro: ticket 174, the Session page shows one notice at a time (this PR)

**Went well**

- Design language 3.2 already named the order, so the change is one small ranking function
  (`web/src/sessionNotice.ts`) with a unit test, and the page draws whichever it picks. Limited
  and the Host's notice kept their own places untouched.
- The stand-in's `/ask` and `loseConversation` made both stacked cases real on a phone: a
  carried-on Session with a lost conversation that then exits, and one that then waits.

**Went badly**

- The first run of the new e2e killed the wrong launch: the harness lists more launches than
  one per Session, so `launches()[1]` was not the carried-on Session's. It reads `.at(-1)` now.
- The ticket ranks "a Carry on error" between the end and a lost conversation, but a failed
  Carry on has been a Callout at its button since ticket 170, and 3.2 says a Callout never counts
  against the one notice. Nothing to rank, so it isn't (a call in the PR).

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. The page still tests `notice ===` once per Alert; a map of kind to
  Alert would read better once ticket 263 gives the notices their actions, so it waits for that.
- Spec: "nothing that was shown before is lost" was only checked on the old single-notice path;
  the exited-and-lost e2e now reads the lost conversation in the Idea's History too.

**UX drift:** none. The Waiting notice over the Reading view also yields to a lost conversation
now, which 3.2's order implies but its sentence didn't name; it does now.

**Way through:** Storyboards 3, 11 and 12 lose their "notices stack" gaps. The notices still
push the terminal down as they arrive; that is #190's.

**Did the docs drift?** The guide's Intervene page says one notice shows at a time; the
Storyboards' gap rows go. No screenshot shows two notices, so none is made again. The branch and
worktree go with the merge.

**Change**

- When a ticket from the UI audit names a state, check it against the code first: two of this
  one's three notices were already ranked, and its third no longer exists.

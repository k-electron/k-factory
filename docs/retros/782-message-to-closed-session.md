# Retro: issue 782, a message to a Session closed a moment earlier answered 500 (this PR)

**Went well**

- The random walks found it twice: a message sent in the same moment as a Move or a close that
  ended its Session. The checks passed, the Session went, and tmux's "can't find session"
  reached the Owner as Internal error.
- Red first and certain: with Claude Code held before it is ready, the message waits for the
  Grill Prompt owed to it, so the test closes the Session while it waits.
- The fix answers it as a stopped Session is answered already: refused, with the way to carry
  on. A draft carried to the Terminal view gets the same.

**Went badly**

- The issue said 404; a stopped Session already answers 409 with its words, so this does too.

**What review found:** lint, typecheck and the Compose, typed Prompt, API and recovery tests
pass.

**Findings that affect real use:** a message sent as its Session closed showed Internal error.
Now it says the Session has stopped and offers to carry on.

**Did the UX drift?** No.

**Did the docs drift?** No.

**Change**

- None new.

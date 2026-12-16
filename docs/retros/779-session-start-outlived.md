# Retro: issue 779, a Session a Move started kept running when its Workspace or Idea was deleted meanwhile (this PR)

**Went well**

- The random walks on a test bed (a real server, tmux, the mock Claude and the fake GitHub)
  found it: a Move and a Workspace delete in the same burst answered 500. A loop of 30 such
  races leaked 5 running Claude Code Sessions that no row recorded, so nothing would ever close
  them.
- Red first, made certain rather than timed: the harness can now hold a Session's start just
  before tmux runs it, so each test deletes the Workspace or the Idea while the Move waits there.
- The fix is where the gap is: `Sessions.start` records the Session after tmux starts it. When
  that record is refused because the owner is gone, the tmux session is closed and the Move
  answers 404, as any request about a deleted Idea does.

**Went badly**

- The server built its own tmux driver, so the harness's driver could not hold anything. The
  server now takes a driver from its caller, as it takes an updater; only tests pass one.

**What review found:** lint, typecheck and the API, recovery, server start and stop, tmux and
harness tests pass.

**Findings that affect real use:** a Claude Code Session could run on, unseen, after the Owner
deleted an Idea or a Workspace in the moment its Move opened one. Now it is closed.

**Did the UX drift?** No; a 404 shows as the Idea being gone, which it is.

**Did the docs drift?** No.

**Change**

- None new: the walks keep going, and each real failure they find gets its own issue.

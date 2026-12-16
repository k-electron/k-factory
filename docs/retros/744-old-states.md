# Retro: issue 744, the upgrade paths and shims for states no install has (this PR)

**Went well**

- No install exists yet, so every upgrade that carried an older database onto today's Pipeline
  had nothing to carry. Dropping them, with the frozen first, AI-DLC and Matt-flows defaults they
  read, took about 900 lines out. The Stages, Routes and Flows now sit in `pipeline.ts` written
  out once, as a new install gets them.
- A dump of a fresh install's Pipeline before and after the change came out identical, so a new
  install is untouched.
- The red test came first: a database from before the oldest upgraded schema failed with a raw
  SQLite error on the old code, and is now refused, untouched, with what to do.

**Went badly**

- The issue named schema 14 as the floor. Migration 14 still read the frozen Grill defaults to
  give Grill its Return Prompt, so the floor is 15, the first schema after the dropped upgrades.
- The survey called the unmarked-pane rule a shim for Sessions launched before ticket 354. It also
  covers a pane whose Claude Code is still starting, so the rule stays and only its comment changed.

**What review found:** no code fixes and no loosened tests. It found doc lines still describing the
dropped upgrades: the tmux mark's comment, ADRs 0006, 0018 and 0059, and four store comments. All
fixed in this PR.

**Findings that affect real use:** none; the Owner's first install starts at today's schema.

**Did the UX drift?** No; nothing the app draws changed.

**Did the docs drift?** ADRs 0006, 0009, 0010, 0017, 0018, 0052 and 0059 carry ticket-744
amendments. The upgrade fixture is now one at schema 15. The branch and worktree go with the merge.

**Change**

- When a survey calls something a shim, check every state that reaches it before removing it.

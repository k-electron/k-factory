# 37. Claude Code's status line feeds the meters, through the pane

The Owner, Dec 10: context meters and usage meters should be plainly visible everywhere they are relevant to the context (spec 165). k-factory needs each Session's context fill and the plan's usage. Claude Code's status line is the one documented source of both: it runs at start, after each reply, after `/compact` and when a usage window resets, with `context_window.*` and `rate_limits.five_hour` / `seven_day` on stdin (`docs/research/meters.md`).

## Decision

- Every launch's `--settings` carries a `statusLine` command beside the hooks (ADR 0006). It puts the JSON and the second it was read in its pane's options; k-factory's poll reads them as it reads what the hooks set. Nothing in the pane talks to k-factory over the network.
- A `statusLine` in `--settings` replaces the Owner's, so the command then runs the Owner's own status line, the one Claude Code would have run (the Workspace's local settings, its shared settings, then the Owner's user settings), on the same input, and prints what it prints. The Owner's padding and refresh interval carry over. With none, it prints nothing.
- The server parses the JSON, not the pane: a status line without `jq` can't pick nested fields safely, and the server can.
- Context fill is per Session and lives only in its pane. Plan usage is the account's, so the newest reading from any Session is stored and outlives the Session. A `StopFailure` hook matching `rate_limit` marks the plan limited until the fullest window resets.

## Considered Options

- **Calling k-factory's API from the pane.** It sits behind the tailnet login guard, so the pane would need a token.
- **Reading the Transcript's `usage`.** Its format is internal to Claude Code and changes between versions; it has no plan usage.
- **Hooks.** None carries context fill or plan usage.

## Consequences

- An Owner with no status line of their own gets an empty status line row, and Claude Code drops a few footer hints such as `? for shortcuts`.
- The Owner's status line is read at launch: a change to it reaches running Sessions only when they start again.
- Readings carry whole seconds, so within a second k-factory orders them by when it first saw each, and a reading in the same second as the kept one replaces it. On the first look after a start, which can't tell them apart, the kept one stands.
- Unverified on the Host until checked (ADR 0027's list): that `--settings` carries `statusLine`, that it runs in a detached pane and under focus view, and that it stays blank until a folder is trusted.

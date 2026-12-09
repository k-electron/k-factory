# 3. The checkout is the install, and it carries its own toolchain

The Host keeps one clone of this repo at `~/Library/Application Support/k-factory/app`.
`scripts/bootstrap.sh` puts the pinned Node (checked against its SHA-256) and pnpm in its
`.runtime/` folder, so nothing is installed globally (PRINCIPLES.md 10). The Installed
instance runs from that clone with that Node, which runs the TypeScript directly.

`k-factory install` builds and tests the clone, writes two LaunchAgents (the server, and an
update job every hour) and publishes the server with `tailscale serve`.

`k-factory update` (run by that job) fast-forwards to `main`, builds, runs the tests and
restarts the server; if anything fails it returns to the commit it had (PRINCIPLES.md 3).

## Consequences

- The only host dependencies are tmux, Tailscale, git, `gh` and Claude Code.
- `k-factory uninstall --purge` removes everything k-factory put on the Host: the
  LaunchAgents, the `tailscale serve` entry, its tmux sessions, its data and logs. Deleting the
  clone finishes it.
- What reaches `main` reaches the Host within the hour, so `main` must always pass its tests.

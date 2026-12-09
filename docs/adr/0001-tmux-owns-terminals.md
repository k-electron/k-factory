# 1. tmux owns the terminals

Every Session is the real Claude Code TUI (PRINCIPLES.md 8), run inside a tmux session named
`kf-<session id>` on the Instance's own socket. The server attaches to it through node-pty
only while a browser shows it; xterm.js draws it in the browser (PRINCIPLES.md 12).

## Consequences

- Sessions outlive the server, a restart, an update and a closed browser tab. The LaunchAgent
  sets `AbandonProcessGroup` so launchd never takes tmux down with the server.
- A Session's state (running, Exited or stopped) is read from tmux (`list-panes`, its first
  pane), never stored.
- A stopped Session continues with `claude --resume <conversation>`, or starts that same
  conversation when there is nothing to resume, as in k-bench.
- A Session's pane stays after Claude Code exits (`remain-on-exit`), so its last words stay
  readable until the Owner closes it. An Exited Session's terminal shows a copy of its pane
  (`capture-pane`), because tmux redraws a dead pane badly when a new client resizes it.
- Each Session runs under the owner's login shell, in the Workspace's folder, so the owner's
  PATH, `gh` login and Claude settings apply.
- tmux keeps the scrollback; xterm.js keeps none.

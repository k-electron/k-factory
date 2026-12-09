# 1. tmux owns the terminals

Every Session is the real Claude Code TUI (PRINCIPLES.md 8), run inside a tmux session named
`kf-<session id>` on the Instance's own socket. The server attaches to it through node-pty
only while a browser shows it; xterm.js draws it in the browser (PRINCIPLES.md 12).

## Consequences

- Sessions outlive the server, a restart, an update and a closed browser tab. The LaunchAgent
  sets `AbandonProcessGroup` so launchd never takes tmux down with the server.
- Whether a Session is running is read from tmux (`list-sessions`), never stored.
- Firing a Prompt into a running Session pastes it with bracketed paste and presses Enter, as
  if typed. A stopped Session continues with `claude --resume <conversation>`.
- Each Session runs under the owner's login shell, in the Workspace's folder, so the owner's
  PATH, `gh` login and Claude settings apply.
- tmux keeps the scrollback; xterm.js keeps none.

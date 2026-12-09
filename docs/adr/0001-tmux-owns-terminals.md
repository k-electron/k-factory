# 1. tmux owns the terminals

Every Session is the real Claude Code TUI (PRINCIPLES.md 8), run inside a tmux session named
`kf-<session id>` on the Instance's own socket. The server attaches to it through node-pty
only while a browser shows it; xterm.js draws it in the browser (PRINCIPLES.md 12).

## Consequences

- Sessions outlive the server, a restart, an update and a closed browser tab. The LaunchAgent
  sets `AbandonProcessGroup` so launchd never takes tmux down with the server.
- Whether a Session is running is read from tmux (`list-sessions`), never stored.
- A Prompt is pasted into Claude Code's input with bracketed paste and left unsent (ADR-0005).
  A stopped Session continues with `claude --resume <conversation>`.
- A Session's pane stays after Claude Code exits (`remain-on-exit`), so its last words stay
  readable until the owner closes it.
- Each Session runs under the owner's login shell, in the Workspace's folder, so the owner's
  PATH, `gh` login and Claude settings apply.
- tmux keeps the scrollback; xterm.js keeps none.

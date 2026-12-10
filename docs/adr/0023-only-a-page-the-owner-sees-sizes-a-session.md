# 23. Only a page the Owner sees sizes a Session

A Session has one window size, which every Device attached to it shares. With tmux's own `window-size latest`, tmux gives the window to whichever client was active last, and it can't tell a hidden laptop tab, reconnecting in the background, from the phone in the Owner's hand. So a tab left open on a laptop could shrink the phone's view, and Claude Code redrew at each change (#52). k-bench hit the same and fixed it in its ADR 0011.

## Decision

- Each Session's window has `window-size manual`, set as the Session is created, so tmux never resizes it on its own. k-factory sizes it with `resize-window`.
- One terminal at a time **holds** a Session: the last to claim it, while it stays open. The Session takes the holder's size and follows its resizes.
- A terminal claims when:
  - its socket opens while its page is visible, reconnects included;
  - its page becomes visible;
  - the Owner types into it (not scrolling, and not what the terminal answers by itself).
- A terminal lets go when its page is hidden or its socket closes. The Session keeps its size until the next claim.
- Keys that claim a Session reach Claude Code only once the window has taken their terminal's size, or after half a second, so Claude Code reads them at the size it will draw at (k-bench 9520c0a).

## Considered Options

- **Keep `latest`, pin the size when the sizing client leaves.** Smaller, but a hidden tab's background reconnect still counts as activity to tmux, and a page becoming visible still can't claim (k-bench ADR 0011).
- **Set `window-size manual` globally.** tmux 3.4's server exits on `new-session -d` while the global value is manual, so it is set on each Session's window instead.

## Consequences

- Sessions created before this change take `manual` at their first claim: `resize-window` sets it.
- A window the Owner adds inside a Session by hand follows tmux's default, and only the Session's first window is sized. k-factory never adds windows.
- tmux holds back a pane's resize that follows another within a fraction of a second, so keys sent in that moment can still reach Claude Code at the old size. A person doesn't switch Devices that fast.

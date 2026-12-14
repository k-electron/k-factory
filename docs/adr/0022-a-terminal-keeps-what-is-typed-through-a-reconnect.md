# 22. A terminal keeps what is typed through a reconnect

A phone drops its sockets when it sleeps, changes network or loses signal. Each terminal is one tmux client on one WebSocket (ADR 0001), so a dropped socket is a terminal that stops answering until something reconnects it (#51). k-bench reconnects, but drops whatever is typed while the socket is down.

## Decision

- A dropped terminal socket is retried with backoff (0.5 s, doubling, at most 5 s), and at once when the page becomes visible again, or the browser comes back online while the page is visible. A hidden page is a sleeping phone, where a socket only drops again (k-bench fixed the same).
- The backoff resets only once a socket has drawn something, so a Host that accepts and closes straight away isn't hammered.
- While a retry waits the terminal shows **Reconnecting**, and what the **Owner** types is kept and sent in order once a socket opens. A Grill reply typed as the phone wakes reaches Claude Code.
- The server keeps what a new socket sends until tmux's first output: before then tmux hasn't found the **Session**, and the pty's line discipline would turn ^U and Enter into line editing. A socket that closes before tmux attaches starts no tmux client.
- Each socket's first output replaces the screen in one frame: a soft reset and a synchronized update, ended by tmux's own (its `sync` terminal feature), as in k-bench.
- A socket that ends because its **Session** ended isn't retried.

## Considered Options

- **Dropping input while down, as k-bench does.** Simpler, but loses a reply typed at the worst moment, and the Owner can't tell it was lost.

## Consequences

- Keys typed into a socket that iOS left looking open after a sleep, but is dead, were still lost: nothing said it was dead until it closed. k-bench has the same gap. Closed by ADR 0058 (ticket 392): a ping as the page wakes, and keys kept until the server acknowledges them.

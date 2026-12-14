# 58. A terminal proves its socket alive, and keeps keys until the server has them

ADR 0022 keeps what is typed while a terminal's socket is closed, and leaves one gap open: after a sleep iOS can leave a socket looking open when it is dead, and keys typed on wake go into it and are lost. Ticket 392 closes it; its grill is `docs/grills/2026-12-14-keys-after-sleep.md`.

## Decision

- **The page asks whether its socket is alive.** It sends `ping` as it wakes (the page becomes visible, the browser comes back online, or the page is shown again from the back-forward cache), and every 5 s while it is visible and the server has said nothing (the Host stream's beat, ADR 0040). The server answers `pong` at once, before tmux has attached too. A hidden page doesn't ask.
- **No answer in 3 s means the socket is dead.** Anything the server sends counts as an answer. An Owner's key that isn't acknowledged starts the same wait, so keys typed on wake don't wait for the next beat. A dead socket is left: its handlers come off, it is closed, and a new socket opens at once. The terminal says Reconnecting meanwhile, as for a dropped socket (design language 3.2).
- **Keys are kept until the server has them.** The page numbers each of the Owner's keys (`seq`, from 1); the server answers `ack` with the highest number it has written to the Session's tmux client. Every kept key goes again, in order, on each new socket. What the terminal answers by itself (#5), resizes and claims aren't numbered or sent again: they belong to one tmux client, and each socket opens at the terminal's size and claims as it opens (ADR 0023).
- **Never twice.** Each terminal on a page has a random `client` id in its sockets' address. The server remembers, per Session and client, the highest `seq` it took, for an hour after the client's last socket closed and for at most 500 clients, and drops a key it already took, answering `ack` again. A socket's tmux client is closed only once the keys it took are written, and 250 ms after, so it can pass the last of them on to tmux: a key taken is a key typed.
- **`ack` and `pong` are binary frames**, JSON inside; the Session's output stays text. tmux may write anything, so no prefix could set a message of the app's apart, and wrapping all output would cost every frame.

## Considered Options

- **Server beats, as the Host stream has.** Only the page knows when it wakes; a beat every few seconds would still leave the first keys after a wake waiting for the silence to run out.
- **A shorter wait, or a longer one.** A tailnet round trip is well under a second; 3 s leaves a just-woken phone room. A false alarm costs one reconnect and a redraw and loses no key.
- **Acknowledging by count instead of by number.** A count can't tell a key sent twice on two sockets from two keys.

## Consequences

- ADR 0022's open point is closed: keys typed into a dead socket arrive once the page reconnects, at most about 3 s after they were typed.
- A visible page with a quiet Session sends one small message every 5 s, and the server one back.
- A Host restart forgets every client: a key written just before it, whose `ack` never left, would be typed again. Rare, and noted here rather than kept on disk.
- A phone that slept for over an hour sends its kept keys to the Session as new keys: none were taken, since the socket was dead.

# Grill: keys typed after an iPhone sleeps aren't lost (ticket 392)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, PRINCIPLES.md, ADRs 0001, 0022, 0023 and 0040, the
design language (3.2) and the code on `main` (`web/src/keepConnected.ts`,
`web/src/terminalConnection.ts`, `src/server/terminal.ts`). The calls the agent made are marked
**(call)**.

## The ticket's questions

> the acknowledgement protocol, the heartbeat timing, and how WebKit's e2e simulates a sleep.

## Questions and answers

1. **What is lost today, exactly?** After a sleep iOS can leave a terminal socket looking open
   when it is dead. Keys typed on wake go into it, `send` succeeds, and nothing says otherwise
   until the socket closes, which may take minutes. ADR 0022 keeps keys typed while a socket is
   *closed*; it names this gap as its open point.
2. **How does the page find out a socket is dead?** It asks. The page sends `ping`; the server
   answers `pong` at once, before tmux has attached too, since a slow attach isn't a dead
   socket. Anything the server sends counts as an answer: output, an acknowledgement or a pong.
   A browser can't send WebSocket's own ping frame, so it is a message of the app's.
3. **When does it ask?** As the page wakes (it becomes visible, the browser comes back online,
   or the page is shown from the back-forward cache), and every 5 s while it is visible and the
   server has said nothing in that time: the Host stream's beat (`HEARTBEAT_MS`, ADR 0040). A
   hidden page doesn't ask: a sleeping phone's socket only drops again, as ADR 0022 says.
4. **And when the Owner types?** **(call)** An Owner's key that isn't acknowledged starts the
   same wait as a ping. Keys typed on wake are the case the ticket is about, so they must not
   wait for the next beat.
5. **How long is "no answer in time"?** **(call)** 3 s (`ANSWER_MS`). A tailnet round trip, even
   relayed, is well under a second; 3 s leaves room for a phone that has only just woken. A
   false alarm costs one reconnect and a redraw, and loses nothing, since keys are kept until
   acknowledged.
6. **What happens to a socket that doesn't answer?** It is left: its handlers are taken off, it
   is closed, and a new socket opens at once, as a wake opens one. Waiting for a dead socket's
   close is what loses the keys today; WebKit may not report it for a long time.
7. **What does "acknowledged" mean?** **(call)** The server has written the key to the Session's
   tmux client. The page numbers each of the Owner's keys (`seq`, from 1, for the life of the
   terminal on the page); the server answers `ack` with the highest number it has written.
   Until then the page keeps the key, and sends every kept key again, in order, on each new
   socket.
8. **How is a key never sent twice?** The server remembers, per terminal on a page, the highest
   `seq` it has taken, and drops a key it has already taken, answering `ack` again. A terminal on
   a page says who it is with `client`, a random id in the socket's address, the same for each of
   its sockets. A key the server took on a socket that then died is still written: the old
   socket's tmux client is closed only after its writes are done.
9. **Which messages are numbered?** Only the Owner's keys. What the terminal answers by itself
   (tmux's queries, #5) is about that tmux client and means nothing to the next one, so it is
   neither numbered nor sent again. Size and claim messages aren't either: each socket opens at
   the terminal's size and claims as it opens (ADR 0023).
10. **How does the server tell an acknowledgement from the Session's output?** **(call)** It
    sends `ack` and `pong` as binary frames, JSON inside; the Session's output stays text. Output
    is whatever tmux writes, so no prefix could mark a message of the app's apart from it, and
    wrapping every frame of output in JSON would cost every frame for a few small messages.
11. **How long does the server remember a page?** **(call)** An hour after its last socket
    closed, and at most 500 pages: a phone asleep for longer than that sends its kept keys into
    a fresh tmux client. A Host restart forgets every page; a key it wrote just before the
    restart, whose `ack` never left, would then be typed twice. That is rare, and a restart
    redraws the whole screen anyway.
12. **What does the Owner see while it reconnects?** **(call)** What design language 3.2 already
    gives a terminal reconnecting: the Reconnecting badge with a Spinner, ambient, which already
    stands for "what is typed is kept". A dead socket now reaches that state as a dropped one does.
    When the Host itself can't be reached, the Host notice covers the page above it (ADR 0040).
    The badge's own timing (shown after 400 ms, held at least 600 ms) is ticket 190's, which the
    Storyboards already describe, so it isn't changed here.
13. **How does the e2e put a socket to sleep?** Playwright's `routeWebSocket` sits between the
    page and the server and passes each message through. A silenced link passes nothing, either
    way, but closes nothing either: the page's socket stays open and dead, as iOS leaves one. The
    page is then hidden and shown, as iOS does around a sleep (`showThePage`). Two tests: keys
    typed on wake into the dead socket, which arrive once after the page reconnects; and keys
    that reached the server whose acknowledgements were lost, which the page sends again and
    the server drops, so they arrive once too. They run on the Pixel and in WebKit (the iPhone
    project), whose run doesn't block a merge for now (#566).
14. **Is a unit test enough for "never twice"?** The page's half (`keepConnected`) is unit-tested
    with fake sockets: kept keys go again in order, an acknowledged key never does. The
    server's half is tested against the real server with two sockets of one page.

## Calls

- Client pings rather than server beats: only the page knows when it wakes.
- 3 s to answer; any server frame counts.
- `ack` and `pong` as binary frames.
- The server remembers a page's last key for an hour, 500 pages at most.
- The Reconnecting badge as it is; its timing stays with ticket 190.

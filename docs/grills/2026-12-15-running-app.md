# Grill: how the Owner sees an Idea's running app from the phone (#654)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #654, PRINCIPLES.md 2, ADR 0002 (reachable only on the tailnet),
`src/server/access-guard.ts`, `scripts/tailscale-serve.ts`, `web/src/markdown.ts`, Tailscale's
Serve and Funnel docs, and the code on `main`. The calls the agent made are marked **(call)**.
Not monumental: nothing leaves the tailnet, and the one login still guards every request.

## Questions and answers

1. **What does the Owner have today?** Claude Code starts the project's dev server on the Host
   and prints an address such as `http://localhost:5173/`. The Reading view links it
   (`markdown.ts` links every http and https address), and on the phone it opens the phone's own
   loopback: nothing.
2. **Where does the Owner open it from?** **(call)** From that same link. A Transcript's link to
   the Host's loopback (`localhost`, `127.0.0.1`, `[::1]` or `0.0.0.0`, with a port) opens
   k-factory's preview instead. The Owner already reads the reply that names the address, at
   Build or at Review (Storyboard 5). The Terminal view links nothing today (the map's open
   question), so it is left as is.
3. **Why not under k-factory's own address, at `/preview/5173/`?** A dev server serves from the
   root: Vite's `base` is `/` unless set, and its pages ask for `/@vite/client` and `/src/...`.
   Under a path they would ask k-factory for those. **(call)** The preview gets its own origin,
   served from its root.
4. **What gives it its own origin on the tailnet?** A second `tailscale serve` entry, as
   k-factory's own (`servePublishArgs`): an HTTPS port on the tailnet to a second listener on the
   Host's loopback. Tailscale documents 443, 8443 and 10000 as the ports Funnel may listen on, and
   a port is either Serve's or Funnel's. **(call)** The preview defaults to HTTPS port 10000, one
   of those three, k-factory having 8443 and k-bench 443; `--preview-https-port` picks another.
   Its loopback listener is k-factory's port plus one (7781 installed, 7791 dev).
5. **Who gets in?** **(call)** The preview listener sits behind the same `AccessGuard`: the one
   login, and `Origin` equal to `Host` for writes and WebSocket upgrades. It removes the
   `Tailscale-User-Login` header before it forwards, so the app it shows never acts as the Owner,
   even if it is pointed at k-factory's own port.
6. **Can the previewed app drive k-factory?** No. Port 10000 and port 8443 are different origins,
   and k-factory refuses a write or an upgrade whose `Origin` isn't its own `Host`. Cookies are
   shared across ports of one host, but k-factory keeps none (it reads the login header).
7. **Which app does it show?** **(call)** The last one the Owner opened: a link goes to
   k-factory's `/preview/<port>/<path>`, which notes the port and sends the browser to the same
   path on the preview's origin. One at a time keeps it small; opening another link switches.
   The port is kept in memory: a restart forgets it and the preview says so.
8. **What is proxied?** Every request at its own path and query, with its body, and WebSocket
   upgrades (a dev server's live reload), to `127.0.0.1:<port>`. **(call)** Addressed as the dev
   server expects to be: `Host` is `localhost:<port>` (Vite refuses a Host it doesn't know, its
   `server.allowedHosts`), and an `Origin`, already checked against the Preview's own, becomes
   `http://localhost:<port>`. A redirect the app makes to its own loopback address becomes a path
   on the Preview.
9. **What if nothing answers?** **(call)** The preview answers 502 with one plain line: nothing
   answers on that port on the Host, so start the dev server and reload. With no port chosen yet
   it says to open a running app's address from a Session's Reading view.
10. **Installs that already exist?** `k-factory install` publishes both entries, and running it
    again adds the new one; an update doesn't touch `tailscale serve`. `uninstall` removes both
    and `status` lists both. The Owner's first install hasn't happened yet (#2).
11. **Does anything leave the tailnet?** No: Serve only, no Funnel, as for k-factory itself.

## Docs

- ADR 0064 records it beside ADR 0002.
- The Glossary gains **Preview**; the user guide (Review) and `docs/setup.md` say it.

# 64. An Idea's running app opens on the Preview

A Session starts the project's dev server on the Host, and Claude Code prints its address, such
as `http://localhost:5173/`. On the phone that address is the phone's own loopback: it opens
nothing. The Owner reviews from the phone (PRINCIPLES.md 9), so seeing the change run needs the
Host's loopback reachable from the phone, on the tailnet only and behind the one login
(PRINCIPLES.md 2, ADR 0002). Grilled in docs/grills/2026-12-15-running-app.md (#654).

## Considered Options

- **Leave it to the Owner.** Dropped: the Owner would run `tailscale serve` for each dev server
  by hand on the Host, which the phone can't do.
- **Serve it under k-factory's own address, at `/preview/<port>/`.** Dropped: a dev server serves
  from its root (Vite's `base` is `/` unless set), so its pages ask k-factory for `/@vite/client`
  and `/src/...`.
- **Publish each dev server on the tailnet as it starts.** Dropped: nothing would check the login,
  and k-factory would change `tailscale serve` at run time.
- **One Preview origin, behind the same guard, showing the app last opened.** Chosen.

## Decision (#654)

- k-factory runs a second listener on the loopback, its own port plus one (7781 installed, 7791
  for Dev). `k-factory install` publishes it with `tailscale serve` on HTTPS port 10000
  (`--preview-https-port`), one of the ports Tailscale documents for HTTPS, beside k-factory's
  8443; `status` lists it and `uninstall` removes it. Serve only, never Funnel.
- In the Reading view, a link to the Host's loopback (`localhost`, `127.0.0.1`, `[::1]` or
  `0.0.0.0`) with a port opens `/preview/<port>/<path>` on k-factory, which notes the port and
  sends the browser to the same path and query on the Preview's origin.
- The Preview forwards every request and WebSocket upgrade, at its own path, to
  `127.0.0.1:<port>`, with `Host` and any `Origin` as `localhost:<port>`, as a dev server
  expects. It answers 404
  until a port is opened, and 502 in one line when nothing answers there.
- It sits behind the same `AccessGuard` as k-factory: the one login, and `Origin` equal to `Host`
  for writes and upgrades. It removes the `Tailscale-User-Login` header before forwarding, so the
  app never acts as the Owner.
- One app at a time: opening another link switches it. The port is kept in memory only.

## Consequences

- The previewed app can't drive k-factory: its origin's port differs, and k-factory refuses a
  write or upgrade whose `Origin` isn't its own `Host`. k-factory keeps no cookies for it to read.
- An install made before this has no Preview until `k-factory install` runs again; an update
  doesn't touch `tailscale serve`.
- Addresses in the Terminal view aren't links, so they don't open the Preview.

# 2. Reachable only on the tailnet

The server listens on 127.0.0.1 only. `tailscale serve` publishes it over HTTPS on the tailnet
and adds the `Tailscale-User-Login` header to each request (PRINCIPLES.md 2). This mirrors
k-bench's access design.

## Consequences

- Every HTTP request and WebSocket upgrade is refused (403) unless that header equals the one
  login the install recorded, and, for writes and upgrades, `Origin` matches `Host`.
- There is no other way in: no password, no public port, no Funnel.
- The default HTTPS port is 8443, so k-factory sits beside k-bench, which defaults to 443.

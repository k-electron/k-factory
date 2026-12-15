# Retro: ticket 654, the Owner sees an Idea's running app from the phone (this PR)

**Went well**

- Sized as a short grill, then the smallest build: one link rule in the Reading view, one
  listener, one more `tailscale serve` entry. Each fact the grill rests on was looked up:
  Vite's `base` and `server.allowedHosts`, Tailscale's documented HTTPS ports, and k-factory's
  own guard and serve code.
- The Preview reuses `AccessGuard` whole; `wrapFetch` now reads through the same `lets` the
  Preview uses, so the one rule lives in one place.

**Went badly**

- The first run of the redirect test failed for the test's own reason: `fetch` won't send a
  `Host` of its own, so it reached k-factory as `127.0.0.1`. It now asks through `node:http`,
  as `tailscale serve` would, with the tailnet name.
- The macOS Host job's Tailscale stand-in kept one entry, so a second publish would have
  replaced k-factory's. A Red test pinned it before the stand-in kept one entry per port.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: Duplicated Code, the guard's rule written twice (`wrapFetch` and `lets`) and its
  403 body copied into the Preview; both now share one. No other smell from the baseline.
- Spec: the grill's answers each hold. One call added on review and written into the grill:
  the forwarded `Origin` becomes `localhost:<port>` as `Host` does, since servers that compare
  them would refuse a write otherwise.

**Findings that affect real use:** none to file. A link opened from another site could switch
which app the Preview shows; it can't reach anything the Owner can't already open, and the
app never gets the Owner's login.

**Did the UX drift?** No: no new control. The link the Owner already taps now opens something.

# Retro: a Linux Host (#801)

Feature work, grill route ([grill](../grills/2026-12-17-linux-host.md)).

## What happened

The Host can now be a Mac or a Linux machine. `scripts/host-service.ts` puts the service manager
behind one interface: launchd's LaunchAgents on a Mac as before, systemd user units on Linux
(the server, a `oneshot` update and its hourly timer). Settings' Update now starts the update's
unit on Linux. The Linux Host keeps its app and data in `~/.local/share/k-factory` and its logs
in `~/.local/state/k-factory` (ADR 0067). The README, setup, recovery, the guide, the glossary
and the vision say Mac or Linux, and the README's Status caveats are gone.

## What went well

- Only the service manager and three folders were Mac-only, so Linux took one small module and
  a few lines elsewhere, not a second installer.
- `systemd-analyze verify` checks the units as systemd reads them. It exits 0 on a unit it only
  warns about, so the test also fails on any warning that names the file.

## What went wrong

- The unit builders were written before their tests, not test-first.

## What to keep in mind

- Loading the units, like loading the LaunchAgents, is still checked only on a real Host by
  `k-factory status`.

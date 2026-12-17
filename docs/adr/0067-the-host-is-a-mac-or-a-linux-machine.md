# 67. The Host is a Mac or a Linux machine

k-factory was written for one Host, the Owner's Mac: install loads launchd LaunchAgents, keeps
its files under `~/Library`, and refuses anything but macOS. ADR 0065 dropped a systemd install
because the Owner would never run it. The Owner, Dec 17: the Host need not be a Mac; Linux would serve just as well. (#801)

Nothing else was Mac-only: the server, tmux, Claude Code and the GitHub sync already ran on
Linux, where CI runs them (ADR 0065).

## Considered Options

- **Keep the Host a Mac.** Dropped: the Owner asked for Linux too, and only the service manager
  and three folders stood in the way.
- **A container or a system service.** Dropped: Sessions run the Owner's own Claude Code and tmux
  as the Owner (ADR 0054); a system service or a container would run them as someone else.
- **systemd's user manager beside launchd, picked by the platform.** Chosen.

## Decision (#801)

- `scripts/host-service.ts` is the Host's service manager behind one interface: write the
  agents, load them, stop, start or restart the server, remove them. On a Mac it is launchd, as
  before. On Linux it writes three user units in `~/.config/systemd/user`:
  - `k-factory.service`, the server: restarts after a crash, starts with the user's manager.
  - `k-factory-update.service`, a `oneshot` running `k-factory update`.
  - `k-factory-update.timer`, which runs it every hour.
- `KillMode=process` on Linux does what `AbandonProcessGroup` does on a Mac: stopping the server
  leaves tmux, and every Session, running (ADR 0001).
- Settings' Update now starts the update's unit (`systemctl --user start --no-block`) as it
  kickstarts the LaunchAgent on a Mac.
- On Linux the app and data live in `~/.local/share/k-factory` and the logs in
  `~/.local/state/k-factory`; a Mac keeps `~/Library`.
- Two settings are the Owner's, once, and setup names them: lingering, so the user manager runs
  without a login (`loginctl enable-linger`), and Tailscale's operator, so `tailscale serve`
  needs no root. Install changes neither.

## Consequences

- The unit files have unit tests, and on GitHub's Linux runners `systemd-analyze verify`
  checks them. Loading them, like loading the LaunchAgents, is checked on the Host by
  `k-factory status`, not in CI (ADR 0065).
- An installed Mac Host keeps its paths and agents: nothing moves for it.

**Later**: ticket 811 checks loading the units on Linux in CI after all. A GitHub runner is a VM
with systemd, and with lingering on for its own user it has a user manager, so the
`linux-install` job runs install, a crash, update and uninstall through it as setup.md gives
them. A Mac's LaunchAgents are still checked only on the Host.

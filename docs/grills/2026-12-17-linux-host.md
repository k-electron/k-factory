# Grill: a Linux Host

17 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: no answer
needs the Owner's judgement. The ask, summarized: the Host need not be a Mac; Linux would serve just as well. and that the docs can drop all the hedging about being before the first install, expecting things to change, being young and the like. The calls the agent made are marked **(call)**.

## Questions and answers

1. **What is Mac-only today?** The service manager (launchd's LaunchAgents for install, update,
   status, uninstall and Settings' Update now), three folders under `~/Library`, the Tailscale
   app's CLI as a fallback, and install's refusal of anything but macOS. The server, tmux, Claude
   Code and GitHub sync already run on Linux in CI. So nothing bigger blocks Linux.
2. **Which service manager on Linux?** **(call)** systemd's user manager: it runs as the Owner,
   as launchd's agents do, so Sessions keep the Owner's own Claude Code, login and files
   (ADR 0054). A system service or a container would run them as someone else.
3. **How do Sessions survive a restart?** `KillMode=process` stops the server's own process only;
   tmux stays in the unit's group and keeps running, as `AbandonProcessGroup` keeps it on a Mac
   (ADR 0001).
4. **How does the hourly update run?** **(call)** A `oneshot` unit and a timer, every hour from
   the timer's start and from each run, like launchd's `StartInterval`. Update now starts the unit
   with `--no-block`, so the server answers at once and the update's lock stops a second run.
5. **Where do the files go?** **(call)** The XDG folders: `~/.local/share/k-factory` for the
   clone and its data, `~/.local/state/k-factory` for the logs, `~/.config/systemd/user` for the
   units. A Mac keeps its folders, so an installed Mac moves nothing.
6. **What does install do for lingering and Tailscale's operator?** **(call)** Nothing: both are
   settings of the Owner's machine that need root. Setup and the README name the two commands;
   install stops only if the user manager isn't there at all.
7. **How does CI cover it?** **(call)** Unit tests for the units, and `systemd-analyze verify`
   on GitHub's Linux runners. Loading them on a runner would test the runner, not the Host; as on
   a Mac, `k-factory status` checks a real install (ADR 0065).
8. **Which caveats go?** The README's Status section ("young and changes daily", "first install
   ... next, so expect setup to change"). No other public doc had one.

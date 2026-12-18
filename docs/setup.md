# Setting up the Host (once)

This installs k-factory on the Host, a Mac or a Linux machine with systemd. Follow
[Install on a Mac](#install-on-a-mac) or [Install on Linux](#install-on-linux), not both; each
is complete on its own. Afterwards k-factory updates itself every hour from `main`. Run each
step in a terminal on the Host, signed in as the owner.

## Install on a Mac

### 1. Host dependencies

You likely have most of these from k-bench. Install what's missing, with Homebrew:

```sh
brew install tmux gh
```

- **Tailscale**: the Tailscale app, signed in to your tailnet, with HTTPS certificates turned on
  for the tailnet (admin console, DNS, HTTPS Certificates).
- **Claude Code**: `claude` on your PATH and signed in (run `claude` once). See
  [Claude Code's version](#claude-codes-version).
- **GitHub CLI**: `gh auth login`. Install stops if `gh` isn't signed in.

### 2. Matt Pocock's skills

```sh
claude plugin install mattpocock-skills@claude-plugins-official
```

If it says the marketplace isn't found, add it and run the install again:
`claude plugin marketplace add anthropics/claude-plugins-official`.

See [Matt Pocock's skills](#matt-pococks-skills) for the one step each Workspace needs.

### 3. Clone and install

The clone and its data live in `~/Library/Application Support/k-factory`:

```sh
mkdir -p ~/Library/Application\ Support/k-factory
gh repo clone k-electron/k-factory ~/Library/Application\ Support/k-factory/app
cd ~/Library/Application\ Support/k-factory/app
scripts/k-factory install --dry-run
scripts/k-factory install
```

Run install signed in on the Mac's own desktop (Screen Sharing is fine), not only over SSH:
it loads two LaunchAgents in `~/Library/LaunchAgents`, the server and the hourly update, and
macOS runs those only while you are logged in to the desktop. After a restart k-factory starts
when you log in, so turn on automatic login in System Settings, Users & Groups, if the Mac
should come back by itself (FileVault doesn't allow automatic login). Logs go to
`~/Library/Logs/k-factory/`.

Keep your Workspaces outside `~/Documents`, `~/Desktop` and `~/Downloads`: macOS asks on the
Mac's own screen before k-factory may read those folders, and until someone answers there, the
folder picker and those Workspaces' Sessions can't reach them. Then see
[After install](#after-install).

## Install on Linux

### 1. Host dependencies

You likely have most of these from k-bench. Install what's missing with your package manager,
for example on Debian or Ubuntu:

```sh
sudo apt install tmux gh
```

- **Tailscale**: from [Tailscale's Linux page](https://tailscale.com/download/linux), signed in
  to your tailnet (`sudo tailscale up`), with HTTPS certificates turned on for the tailnet
  (admin console, DNS, HTTPS Certificates).
- **Claude Code**: `claude` on your PATH and signed in (run `claude` once). See
  [Claude Code's version](#claude-codes-version).
- **GitHub CLI**: `gh auth login`. Install stops if `gh` isn't signed in.

### 2. Matt Pocock's skills

```sh
claude plugin install mattpocock-skills@claude-plugins-official
```

If it says the marketplace isn't found, add it and run the install again:
`claude plugin marketplace add anthropics/claude-plugins-official`.

See [Matt Pocock's skills](#matt-pococks-skills) for the one step each Workspace needs.

### 3. Two settings of your machine

k-factory runs as a systemd user service, which stops when you log out unless lingering is on,
and `tailscale serve` needs root unless you are Tailscale's operator. Turn both on once:

```sh
sudo loginctl enable-linger "$USER"
sudo tailscale set --operator="$USER"
```

### 4. Clone and install

The clone and its data live in `~/.local/share/k-factory`:

```sh
mkdir -p ~/.local/share/k-factory
gh repo clone k-electron/k-factory ~/.local/share/k-factory/app
cd ~/.local/share/k-factory/app
scripts/k-factory install --dry-run
scripts/k-factory install
```

Install writes three systemd user units in `~/.config/systemd/user`: `k-factory.service`, the
server, and `k-factory-update.service` with its hourly `k-factory-update.timer` (ADR 0067).
Logs go to `~/.local/state/k-factory/`. Then see [After install](#after-install).

## After install

The dry run prints what install would do and changes nothing outside the clone; it fetches
only the clone's own Node and pnpm into its `.runtime/` folder. Both first check the
prerequisites, Tailscale's login and that HTTPS certificates are on for the tailnet, and stop
right away if one is missing (ticket 822). Install builds, runs the tests,
starts the server and publishes it on your tailnet. The tests run before anything is set up, so
if install stops in them, nothing outside the clone has changed: send the failing test's name. It ends by printing the address, like
`https://<your-host>.<tailnet>.ts.net:8443/`. Open that on your phone.

To check it, run `scripts/k-factory status` in the clone: the server loaded and answering, the
hourly update loaded, and the address and the Preview published on your tailnet. On every
change to them, CI runs the Linux steps above on a GitHub runner, from clone to uninstall
(ticket 811); a Mac's install is checked only here.

It uses HTTPS port 8443, leaving 443 to k-bench. Another port: `--https-port <n>`. It also
publishes the **Preview**, where an Idea's running app opens from the phone, on HTTPS port
10000; another port: `--preview-https-port <n>`. An install made before the Preview has none
until you run `scripts/k-factory install` again.

## Matt Pocock's skills

The Pipeline's prompts use these skills in your Workspaces. In each project you add as a
Workspace, run `/setup-matt-pocock-skills` once in Claude Code (a Grill Session is a fine place
to do it). The k-factory repo itself needs none: its `CLAUDE.md` and `docs/agents/` are that
setup, so added as a Workspace it shows as set up, and the skills its own development uses
(`/tdd`, `/code-review` and the rest that `AGENTS.md` names) come from this same plugin. CI
checks that each skill a Stage, k-factory's development or Skills setup uses is in the plugin
(ticket 528).

## Claude Code's version

k-factory runs your own Claude Code for every Session and leaves its updates to it; it installs
no copy of its own (ADR 0054). CI checks k-factory against one pinned Claude Code release
(ADR 0053); install and `k-factory status` show your version beside it. A newer Claude Code is
expected and gets no warning; if a Session won't start after Claude Code updates, the pinned
release is the one known to work.

## Afterwards

- **Updates** happen by themselves every hour. To update now, tap **Update now** in Settings'
  Version, or run `scripts/k-factory update` in the clone.
  A new version that fails to build or test is not installed, and one that doesn't answer
  within a minute of its restart is taken back out: the update goes back to the commit you had
  and, if the new version had already changed your data, puts its Snapshot back, keeping the
  changed database in `backups/` as a `failed-` copy. Settings shows the running commit and
  how the last update went, with the reason if it failed.
  Before a new version changes how your data is stored, k-factory takes a **Snapshot** of
  its database in the `data/backups/` folder beside the clone and keeps the last
  three. If the Snapshot can't be written (a full disk), nothing changes and the server doesn't
  start; the log says why. A version older than your data won't start on it: see
  [When the data is newer than the code](#when-the-data-is-newer-than-the-code).
- **Status**: `scripts/k-factory status` in the clone, with your Claude Code's version beside
  the pinned one.
- **Logs**: `server.log` and `update.log`, in `~/Library/Logs/k-factory/` on a Mac and
  `~/.local/state/k-factory/` on Linux.
- **Recovery**: when Carry on can't help or k-factory's page doesn't load, see
  [recovery.md](recovery.md). `scripts/k-factory recover` works with the server stopped.
- **Remove**: `scripts/k-factory uninstall --purge`, then delete the folder you cloned into,
  clone and all: `rm -rf ~/Library/Application\ Support/k-factory` on a Mac, or
  `rm -rf ~/.local/share/k-factory` on Linux. That ends any running Sessions and removes
  everything k-factory added: `launchctl list | grep k-factory` on a Mac, or
  `systemctl --user list-unit-files | grep k-factory` on Linux, then prints nothing.
  Without `--purge`, your Workspaces and Ideas are kept in that folder's `data/`, so delete only
  `app/` then.

Your running Sessions keep running through updates and restarts: they live in tmux.

## When the data is newer than the code

If k-factory's page doesn't load and its `server.log` ends with
`k-factory.db has schema N, but this version of k-factory knows M`, the checkout runs an older
version than the one that last stored your data, usually because the clone was moved back by
hand. k-factory refuses to start rather than change data it doesn't understand, and leaves the
file as it was.

- **Move forward again** (the usual fix): `scripts/k-factory update` in the clone.
- **Or put back the Snapshot** taken before that newer version changed the data. Anything done
  in k-factory since then is lost from the app, but stays on disk in `backups/aside/`:

  On a Mac:

  ```sh
  cd ~/Library/Application\ Support/k-factory/data
  ls backups/   # before-schema-<M>-<time>.db: take the newest whose schema is the M in the log
  launchctl bootout gui/$(id -u)/com.k-factory.server
  mkdir -p backups/aside && mv k-factory.db* backups/aside/
  cp backups/before-schema-<M>-<time>.db k-factory.db
  launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.k-factory.server.plist
  ```

  On Linux:

  ```sh
  cd ~/.local/share/k-factory/data
  ls backups/   # before-schema-<M>-<time>.db: take the newest whose schema is the M in the log
  systemctl --user stop k-factory
  mkdir -p backups/aside && mv k-factory.db* backups/aside/
  cp backups/before-schema-<M>-<time>.db k-factory.db
  systemctl --user start k-factory
  ```

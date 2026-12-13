# Setting up the Mac mini (once)

This installs k-factory on the Host. Afterwards it updates itself every hour from `main`.
Run each step in Terminal on the Mac, signed in as the owner.

## 1. Host dependencies

You likely have most of these from k-bench. Install what's missing:

```sh
brew install tmux gh
```

- **Tailscale**: the Mac app, signed in to your tailnet, with HTTPS certificates turned on for
  the tailnet (admin console, DNS, HTTPS Certificates).
- **Claude Code**: `claude` on your PATH and signed in (run `claude` once).
- **GitHub CLI**: `gh auth login`. k-factory uses it to open each Idea's Issue in its
  Workspace's repo, and install stops if `gh` isn't signed in.

## 2. Matt Pocock's skills

The Pipeline's prompts use these skills in your Workspaces:

```sh
claude plugin install mattpocock-skills@claude-plugins-official
```

In each project you add as a Workspace, run `/setup-matt-pocock-skills` once in Claude Code
(a Grill Session is a fine place to do it).

## 3. Clone and install

```sh
mkdir -p ~/Library/Application\ Support/k-factory
gh repo clone k-electron/k-factory ~/Library/Application\ Support/k-factory/app
cd ~/Library/Application\ Support/k-factory/app
scripts/k-factory install --dry-run
scripts/k-factory install
```

The dry run changes nothing and prints what install would do. Install downloads its own Node
into the clone's `.runtime/` folder, builds, runs the tests, starts the server and publishes it
on your tailnet. It ends by printing the address, like
`https://<your-host>.<tailnet>.ts.net:8443/`. Open that on your phone.

It uses HTTPS port 8443, leaving 443 to k-bench. Another port: `--https-port <n>`.

## Afterwards

- **Updates** happen by themselves every hour. To update now:
  `~/Library/Application\ Support/k-factory/app/scripts/k-factory update`.
  A new version that fails to build or test is not installed, and one that doesn't answer
  within a minute of its restart is taken back out: the update goes back to the commit you had
  and, if the new version had already changed your data, puts its Snapshot back, keeping the
  changed database in `backups/` as a `failed-` copy. Settings shows the running commit and
  how the last update went, with the reason if it failed.
  Before a new version changes how your data is stored, k-factory takes a **Snapshot** of
  its database in `~/Library/Application Support/k-factory/data/backups/` and keeps the last
  three. If the Snapshot can't be written (a full disk), nothing changes and the server doesn't
  start; the log says why.
- **Status**: `scripts/k-factory status` in the clone.
- **Logs**: `~/Library/Logs/k-factory/` (`server.log`, `update.log`).
- **Recovery**: when Carry on can't help or k-factory's page doesn't load, see
  [recovery.md](recovery.md). `scripts/k-factory recover` works with the server stopped.
- **Remove**: `scripts/k-factory uninstall --purge`, then delete the clone. That ends any
  running Sessions and removes everything k-factory added. Without `--purge`, your Workspaces
  and Ideas are kept.

Your running Sessions keep running through updates and restarts: they live in tmux.

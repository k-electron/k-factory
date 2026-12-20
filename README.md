# k-factory

A visual orchestrator that drives the Claude Code TUI through a Pipeline of Stages, from your
phone, reachable only on your tailnet.

[![CI](https://github.com/k-electron/k-factory/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/k-electron/k-factory/actions/workflows/ci.yml?query=branch%3Amain)
[![OSV-Scanner](https://github.com/k-electron/k-factory/actions/workflows/osv-scanner.yml/badge.svg?branch=main)](https://github.com/k-electron/k-factory/actions/workflows/osv-scanner.yml?query=branch%3Amain)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/board-phone-dark.png">
    <img alt="A Workspace's board on a phone: the Idea queue, then the Grill Flow's Stages with an Idea at Grill waiting for you, one at Spec and one at Build" src="docs/screenshots/board-phone-light.png" width="250">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/chat-waiting-phone-dark.png">
    <img alt="A Session in the Chat view on a phone: a Grill asks where Share sheet should live, with its recommendation, under a notice that Claude Code is waiting for you" src="docs/screenshots/chat-waiting-phone-light.png" width="250">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/idea-sheet-phone-dark.png">
    <img alt="An Idea's sheet on a phone: Export to CSV at the Build stage, led by its Session, then Move to Retro, marked optional, its three Tickets, one done, and Move to" src="docs/screenshots/idea-sheet-phone-light.png" width="250">
  </picture>
</p>

## What it is

k-factory is for one person who builds software with Claude Code and wants to run that work
from their phone. It runs on your own Mac or Linux machine and gives you a board for each
project:

1. You drop **Ideas** into a project's queue whenever they come to you.
2. Each Idea moves through the **Stages** of an AI-assisted development lifecycle, after Matt
   Pocock's skills: grill, spec, tickets, build and retro.
3. At each Stage, k-factory opens the real Claude Code TUI in the right folder, with the Idea's
   Issue and the Stage's **Prompt** typed in and not sent. You read along, answer its
   questions and move the Idea on, from your phone or a laptop.

Every Idea is a GitHub Issue in its project's repo, and its work happens on its own branch.
Claude Code is your own, on your own plan: k-factory starts it and keeps track of it, and calls
no model itself.

What it is not: a hosted service, a multi-user tool, or anything reachable off your tailnet. It
admits one Tailscale login, yours, and its Host is your own machine.

## Getting started

You need a Mac or a Linux machine with systemd as the **Host**, where k-factory and every
Session run, with Tailscale signed in to your tailnet and HTTPS certificates turned on, and
Claude Code (`claude`) and the GitHub CLI (`gh`) signed in. Then follow the steps for your
Host, in a terminal on it.

### On a Mac

```sh
brew install tmux gh
claude plugin install mattpocock-skills@claude-plugins-official
mkdir -p ~/Library/Application\ Support/k-factory
gh repo clone k-electron/k-factory ~/Library/Application\ Support/k-factory/app
cd ~/Library/Application\ Support/k-factory/app
scripts/k-factory install --dry-run
scripts/k-factory install
```

### On Linux

The two `sudo` settings keep k-factory running when you log out and let it publish itself on
your tailnet without root.

```sh
sudo apt install tmux gh
claude plugin install mattpocock-skills@claude-plugins-official
sudo loginctl enable-linger "$USER"
sudo tailscale set --operator="$USER"
mkdir -p ~/.local/share/k-factory
gh repo clone k-electron/k-factory ~/.local/share/k-factory/app
cd ~/.local/share/k-factory/app
scripts/k-factory install --dry-run
scripts/k-factory install
```

### Then

Install builds, tests and starts the server, and ends by printing its address, like
`https://<your-host>.<tailnet>.ts.net:8443/`. Open it on your phone and add it to your Home
Screen. Then:

1. Add a **Workspace**: pick a project folder on the Host.
2. Drop an **Idea** into its queue.
3. Start it on **Grill**, read the Prompt, and send it.

The guide's [first day](docs/guide/first-day.md) walks through those steps, and
[onboarding a project](docs/guide/onboard.md) covers a repo with history. k-factory updates
itself every hour. [Setup](docs/setup.md) has every step in full, with updates, status, logs and
removal, and [recovery](docs/recovery.md) says what to do when something goes wrong.

## A closer look

### A day with it

The main day on a phone and on a desktop: Home, a Workspace's board, an Idea dropped into the
queue and started, its Prompt sent, a Waiting Session's question, and an Idea moved on by its
Route. Made from seeded placeholder data and a stand-in for Claude Code.

<p align="center">
  <img alt="A walkthrough on a phone: Home's Needs you, the alpha board, Price alerts typed into the Idea queue and started on Grill, its Prompt sent in the TUI view, Share sheet's question opened from Answer, and Export to CSV moved to Retro" src="docs/walkthroughs/phone.webp" width="300">
  <img alt="The same walkthrough on a desktop, the board beside each Session" src="docs/walkthroughs/desktop.webp" width="640">
</p>

### What it does

- **Workspaces and the Idea queue**: one Workspace per project folder on the Host, fresh or with
  history, each with a queue for Ideas. See [capture](docs/guide/capture.md).
- **Flows of Stages**: each Flow is drawn as a Metro line. The Grill Flow runs grill, spec,
  tickets, build, review and retro; other lines carry small work, wayfinding, triage and bugs.
  **Routes** send an Idea back, as a review that asks for changes does. See
  [steer](docs/guide/steer.md).
- **Sessions**: Claude Code in tmux, in the Idea's own **worktree** and branch, so Ideas in one
  Workspace run side by side. A Session the plan's limit stopped **carries on** once the limit
  resets, one that crashed or a Host restart stopped carries on by itself in its conversation, and one **Ticket** can be built in a fresh Session of its own.
- **Two views of a Session**: the **Chat view**, which shows the conversation as a chat to
  read and answer and says when Claude Code is waiting for you, and the **TUI view**, Claude
  Code's own terminal UI with the keys a phone lacks. A small floating switch flips between
  them. See [answer](docs/guide/answer.md).
- **Needs you**: Home lists every Session waiting for you, across Workspaces, with the plan's
  meters. See [check](docs/guide/check.md).
- **The Preview**: tap a dev server's address in the Chat view to see the running app from
  your phone, on the tailnet behind the same login. See [review](docs/guide/review.md).
- **Settings**: edit the Stages, their Prompts, Routes and launch options for every Workspace,
  and override a launch option for one. Running Sessions are never changed. See
  [configure](docs/guide/configure.md).

### How it works

```mermaid
flowchart LR
  subgraph device["Your phone or laptop"]
    web["k-factory's web app<br>board, Chat view, TUI view"]
  end
  subgraph host["The Host, your Mac or Linux machine"]
    serve["tailscale serve<br>HTTPS on your tailnet"]
    server["k-factory server<br>on 127.0.0.1"]
    db[("SQLite<br>Workspaces, Ideas, Settings")]
    tmux["tmux"]
    claude["Claude Code<br>one per Session,<br>in the Idea's worktree"]
    transcript["Claude Code's transcripts<br>and status line"]
    updater["Hourly update<br>launchd or systemd"]
  end
  github["GitHub Issues<br>in each Workspace's repo"]

  web <-->|"HTTPS and WebSocket,<br>one login"| serve
  serve <--> server
  server <--> db
  server -->|"opens Sessions,<br>types the Prompt"| tmux --> claude
  claude --> transcript -->|"read back for the<br>Chat view and meters"| server
  server <-->|"gh: Issues, labels,<br>sub-issues"| github
  updater -->|"pull, build, test,<br>restart"| server
```

- **The board and GitHub agree.** An Idea's Issue opens when the Idea is added. The board
  writes each change to the Issue and reads GitHub back, and GitHub wins a change made there
  ([ADR 0013](docs/adr/0013-the-board-reads-github-back-and-github-wins-what-it-changed.md)).
- **Sessions outlive the server.** They live in tmux, so a restart or an update leaves them
  running ([ADR 0001](docs/adr/0001-tmux-owns-terminals.md)).
- **What you read is what Claude Code wrote.** The Chat view comes from Claude Code's own
  transcript, and the meters from its status line
  ([ADR 0025](docs/adr/0025-the-reading-view-reads-claude-codes-transcript.md),
  [ADR 0037](docs/adr/0037-claude-codes-status-line-feeds-the-meters.md)).
- **An update can't strand you.** One that fails to build, test or answer is taken back out,
  with the database as it was
  ([ADR 0052](docs/adr/0052-an-update-snapshots-the-database-and-goes-back-with-it.md)).

### Security

k-factory listens on 127.0.0.1 only. `tailscale serve` publishes it on your tailnet, and it
admits one tailnet login, yours ([ADR 0002](docs/adr/0002-tailnet-only-access.md)).

## Working on this repo

### How it is built

Claude builds k-factory with Claude Code, through Matt Pocock's skills, from GitHub Issues. A
feature is grilled, becomes a spec, then tickets, and each ticket is its own pull request with a
retro. A small fix goes direct, and larger work is wayfound first. The order of the work is the
[roadmap](ROADMAP.md). [AGENTS.md](AGENTS.md) is what the agents follow, and
[PRINCIPLES.md](PRINCIPLES.md) is what nothing may break.

### Develop

The checkout carries its own Node and pnpm, so nothing is installed globally:

```sh
scripts/bootstrap.sh
. scripts/env.sh
pnpm install
pnpm dev
```

`pnpm dev` runs a Dev instance on port 7790, beside any installed one. `pnpm check` runs lint,
typecheck and the unit and server tests, and `pnpm test:e2e` the browser tests on phone and
desktop. [CONTRIBUTING.md](CONTRIBUTING.md) has every command, the tests and the work flow.

```text
src/server/   the server: store, Sessions, tmux, GitHub sync, updates
src/shared/   what both sides share: the Pipeline, the API's types
web/src/      the web app: React, shadcn/ui, xterm.js
e2e/          browser tests, and the docs' pictures and walkthroughs
test/         unit and server tests
scripts/      the k-factory command, bootstrap, CI and checks
docs/         guide, setup, decisions, grills, retros, storyboards
```

### Checks

GitHub CI gates each pull request on Linux and runs the tests its change can reach
([ADR 0051](docs/adr/0051-github-ci-gates-each-pr-and-tests-are-picked-by-blast-radius.md)),
the phone tests in WebKit among them, with a stand-in for Claude Code in the browser tests and
a pinned Claude Code release
([ADR 0053](docs/adr/0053-k-factory-is-checked-against-a-pinned-claude-code-in-ci.md)).
Dependabot keeps the dependencies current and OSV-Scanner
checks them for known vulnerabilities. The docs change in the same pull request as the code
([ADR 0049](docs/adr/0049-the-docs-change-in-the-same-pr-as-the-change.md)).

### Documentation

- [User guide](docs/guide/README.md): what you do with it, task by task.
- [Setup](docs/setup.md) and [recovery](docs/recovery.md): installing it, and what to do when
  something goes wrong.
- [VISION.md](VISION.md), [PRINCIPLES.md](PRINCIPLES.md) and [GLOSSARY.md](GLOSSARY.md): what
  it is for, the rules it follows, and the words it uses.
- [Decisions](docs/adr/): one record for each decision.
- [UX principles](docs/ux-principles.md) and [design language](docs/design-language.md): how
  its screens are chosen and drawn.

## Feedback and contributing

Issues are welcome: they land in `needs-triage` to be looked at. Pull requests from outside
aren't merged, since every change is built from an Issue, so please open an Issue instead.
[CONTRIBUTING.md](CONTRIBUTING.md) says how the work is done.

## Acknowledgements

k-factory stands on [Claude Code](https://github.com/anthropics/claude-code),
[Matt Pocock's skills](https://github.com/mattpocock/skills), [tmux](https://github.com/tmux/tmux),
[Tailscale](https://tailscale.com), [xterm.js](https://xtermjs.org),
[shadcn/ui](https://ui.shadcn.com) and [Primer](https://primer.style).

## License

k-factory is released under the [MIT License](LICENSE).

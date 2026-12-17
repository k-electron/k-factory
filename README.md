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
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/reading-waiting-phone-dark.png">
    <img alt="A Session in the Reading view on a phone: a Grill asks where Share sheet should live, with its recommendation, under a notice that Claude Code is waiting for you" src="docs/screenshots/reading-waiting-phone-light.png" width="250">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/idea-sheet-phone-dark.png">
    <img alt="An Idea's sheet on a phone: Export to CSV at the Build stage, led by its Session, then Move to Review, its three Tickets, one done, and Move to" src="docs/screenshots/idea-sheet-phone-light.png" width="250">
  </picture>
</p>

## A day with it

A walk through the main day, on a phone and on a desktop: Home, a Workspace's board, an Idea
dropped into the queue and started, its Prompt sent, a Waiting Session's question, and an Idea
moved on by its Route. Made from seeded placeholder data and a stand-in for Claude Code.

<p align="center">
  <img alt="A walkthrough on a phone: Home's Needs you, the alpha board, Price alerts typed into the Idea queue and started on Grill, its Prompt sent in the Terminal view, Share sheet's question opened from Answer, and Export to CSV moved to Review" src="docs/walkthroughs/phone.webp" width="300">
  <img alt="The same walkthrough on a desktop, the board beside each Session" src="docs/walkthroughs/desktop.webp" width="640">
</p>

## What it does

- **Workspaces**: one per project folder on your Mac, each with an **Idea queue** to drop
  Ideas into whenever they come. Any repo, fresh or with history, takes the same flow:
  [onboard a project](docs/guide/onboard.md).
- **The Pipeline**: Ideas move through **Stages** on **Flows**, each drawn as a Metro line:
  Matt Pocock's grill, spec, tickets, build and review, with lines for small work, wayfinding,
  triage and bugs.
- **Sessions**: at any Stage, the real Claude Code TUI, running in tmux, opened with the
  Stage's **Prompt** typed in and not sent, for you to edit and send. In a git repo each Idea
  works in its own **worktree** and branch, so Ideas in one Workspace run side by side. A
  Session the plan's limit stopped **carries on** by itself once the limit resets. One
  **Ticket** can be built on its own, in a fresh Session.
- **Two views of a Session**: the **Terminal view**, with the keys a phone lacks, and the
  **Reading view**, which shows the conversation to read and answer, and says when Claude Code
  is waiting for you.
- **The Preview**: tap the address of a dev server a Session started, in the Reading view, to
  see the app running on the Host from your phone, on the tailnet behind the same login.
- **Settings**: edit the Stages, their Prompts, Routes and Launch options for every Workspace,
  and **Override** a Launch option for one. Running Sessions are never changed.

## How it works

```mermaid
flowchart LR
  device["Your phone or laptop"] -->|"tailnet, tailscale serve,<br>one login"| app["k-factory<br>on the Host, your Mac"]
  app --> tmux["tmux"] --> claude["Claude Code<br>in the Idea's worktree"]
  app <-->|"Issues, labels,<br>sub-issues"| github["Each Workspace repo's<br>GitHub Issues"]
```

Each Idea has an Issue in its Workspace's repo, and the board and GitHub keep each other up to
date. Sessions live in tmux, so they outlive the server and its updates.

## Requirements

- A Mac as the **Host**, where k-factory and every Session run.
- Tailscale, signed in to your tailnet, with HTTPS certificates turned on.
- tmux, and the GitHub CLI (`gh`) signed in.
- Claude Code (`claude`), signed in.
- Matt Pocock's skills plugin for Claude Code.

## Getting started

On the Mac, in Terminal:

```sh
brew install tmux gh
claude plugin install mattpocock-skills@claude-plugins-official
mkdir -p ~/Library/Application\ Support/k-factory
gh repo clone k-electron/k-factory ~/Library/Application\ Support/k-factory/app
cd ~/Library/Application\ Support/k-factory/app
scripts/k-factory install --dry-run
scripts/k-factory install
```

Install builds, tests, starts the server and ends by printing its address, like
`https://<your-host>.<tailnet>.ts.net:8443/`. Open that on your phone, then follow the guide's
[first day](docs/guide/first-day.md). [docs/setup.md](docs/setup.md) has every step in full,
with updates, logs and removal.

## Documentation

- [User guide](docs/guide/README.md): what you do with it, task by task.
- [Setup](docs/setup.md) and [recovery](docs/recovery.md): installing it, and what to do when
  something goes wrong.
- [VISION.md](VISION.md), [PRINCIPLES.md](PRINCIPLES.md) and [GLOSSARY.md](GLOSSARY.md): what
  it is for, the rules it follows, and the words it uses.
- [Decisions](docs/adr/): one record for each decision.
- [UX principles](docs/ux-principles.md) and [design language](docs/design-language.md): how
  its screens are chosen and drawn.
- [CONTRIBUTING.md](CONTRIBUTING.md): how it is built and checked.

## How it is built

Claude builds it with Claude Code, through Matt Pocock's skills, from GitHub Issues: a feature
becomes a spec, the spec becomes tickets, and each ticket is its own pull request; a small fix
goes direct and larger work is wayfound first (principles 1 and 4, `AGENTS.md`). GitHub CI gates each pull request, running the tests its change can reach
([ADR 0051](docs/adr/0051-github-ci-gates-each-pr-and-tests-are-picked-by-blast-radius.md)),
and OSV-Scanner checks its dependencies.

## Security

k-factory listens on 127.0.0.1 only. `tailscale serve` publishes it on your tailnet, and it
admits one tailnet login, yours ([ADR 0002](docs/adr/0002-tailnet-only-access.md)).

## Feedback and contributing

Issues are welcome: they land in `needs-triage` to be looked at. Pull requests from outside
aren't merged, since every change is built from an Issue, so please open an Issue instead.
[CONTRIBUTING.md](CONTRIBUTING.md) says how the work is done.

## License

k-factory is released under the [MIT License](LICENSE).

# k-factory

A visual orchestrator for building software with Claude Code, on your own Mac, from your
phone. Reachable only on your tailnet.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/board-dark.png">
    <img alt="A Workspace's board on a phone: the Idea queue, then the Grill Flow's Stages with an Idea at Grill waiting for you, one at Spec and one at Build" src="docs/screenshots/board-light.png" width="320">
  </picture>
</p>

- **Workspaces**: one per project folder, each with an **Idea queue**.
- **Pipeline**: move an Idea through Matt Pocock's full AI-DLC: Grill, Wayfind, Prototype, Spec, Tickets, Build, Review and Retro to Done, with Diagnose for bugs.
- **Sessions**: at any Stage, open the real Claude Code TUI, running in tmux in the Workspace's
  folder, with the Stage's Prompt typed into its input for you to edit and send. A Stage starts
  a Fresh conversation or continues the Idea's last one, with its own model, effort and advisor.
- **Configuration**: edit the Pipeline globally; override model, effort and advisor per
  Workspace. Running Sessions are never changed.

To use it, read the [user guide](docs/guide/README.md). Read [VISION.md](VISION.md) and
[PRINCIPLES.md](PRINCIPLES.md). To install on the Mac, follow
[docs/setup.md](docs/setup.md); when something goes wrong, [docs/recovery.md](docs/recovery.md).
To work on it, see [CONTRIBUTING.md](CONTRIBUTING.md).

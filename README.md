# k-factory

A visual orchestrator for building software with Claude Code, on your own Mac, from your
phone. Reachable only on your tailnet.

- **Workspaces**: one per project folder, each with an **Idea queue**.
- **Pipeline**: move an Idea through Matt Pocock's full AI-DLC: Grill, Wayfind, Prototype, Spec, Tickets, Build, Review and Retro to Done, with Diagnose for bugs.
- **Sessions**: at any Stage, open the real Claude Code TUI, running in tmux in the Workspace's
  folder, with the Stage's Prompt typed into its input for you to edit and send. A Stage starts
  a Fresh conversation or continues the Idea's last one, with its own model, effort and advisor.
- **Configuration**: edit the Pipeline globally; override model, effort and advisor per
  Workspace. Running Sessions are never changed.

Read [VISION.md](VISION.md) and [PRINCIPLES.md](PRINCIPLES.md). To install on the Mac, follow
[docs/setup.md](docs/setup.md); when something goes wrong, [docs/recovery.md](docs/recovery.md).
To work on it, see [CONTRIBUTING.md](CONTRIBUTING.md).

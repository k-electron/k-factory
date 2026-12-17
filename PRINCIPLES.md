# Principles

The owner's principles for k-factory. Every change follows them. They are the owner's, so
only the owner adds to or changes this list.

1. Claude builds autonomously in a new repo on the owner's GitHub and owns the roadmap; the owner sends feedback and feature requests.
2. Reachable only through Tailscale, nothing else.
3. One-time setup on the owner's Mac mini from Claude's instructions, then automatic or lightweight updates.
4. Follow Matt Pocock's development process and skills, run through GitHub issues.
5. Dependabot and Google OSV Scanner in CI.
6. Build and test locally; run GitHub CI/CD on project-level branch merges.
7. Use k-bench (github.com/k-electron/k-bench) for implementation ideas, and read its history for problems the owner hit as a user.
8. Claude Code TUI is the harness that generates the software.
9. Mobile web is primary, tablet and desktop web secondary, nothing beyond that.
10. Self-contained: builds run in an isolated, project-local environment using the stack's own tool (such as venv for Python); the deployed app stays light on the host and removes cleanly, with only the few host dependencies it truly needs (like tmux and Tailscale, as in k-bench).
11. All UI uses shadcn/ui components suited to the problem. Hand-rolled components are rare, only when the need warrants it, and still follow shadcn's style. Non-component UI should not exist.
12. xterm.js and tmux are the likely terminal layer underneath.

## How this repo applies them

- **1, 4**: the roadmap is GitHub issues, worked through Matt Pocock's skills (`AGENTS.md`).
- **2**: the server listens on 127.0.0.1 only and admits one tailnet login ([ADR-0002](docs/adr/0002-tailnet-only-access.md)).
- **3, 10**: the checkout on the Host is the install; it carries its own Node and pnpm in `.runtime/` and updates itself hourly ([ADR-0003](docs/adr/0003-self-contained-install.md), [setup](docs/setup.md)).
- **5, 6**: lint, typecheck and the unit tests a push can affect (`pnpm check:changed`) run locally before every push (`.githooks/pre-push`). GitHub CI and OSV-Scanner run on each pull request, and their pass on its head commit is the merge gate; both run again on `main` after each merge, and OSV-Scanner weekly too. `pnpm ci:local` runs everything locally by hand (`CONTRIBUTING.md`, [ADR-0051](docs/adr/0051-github-ci-gates-each-pr-and-tests-are-picked-by-blast-radius.md)).
- **8, 12**: every Session is the real Claude Code TUI in tmux, shown with xterm.js ([ADR-0001](docs/adr/0001-tmux-owns-terminals.md)).
- **9, 11**: the UI is designed on a phone first and built from `web/src/components/ui/` (shadcn/ui).

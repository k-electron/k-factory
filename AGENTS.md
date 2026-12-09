# k-factory

k-factory is a web app, reachable only on the owner's tailnet, that drives the Claude Code TUI
through a Pipeline of Stages for Ideas in Workspaces on the owner's Mac. See `VISION.md`.

**Read `PRINCIPLES.md` first.** Every change follows the owner's twelve principles. Only the
owner adds to or changes them.

This project uses pnpm, from the checkout's own toolchain: `scripts/bootstrap.sh`, then
`. scripts/env.sh` (see `CONTRIBUTING.md`).

## Agent skills

The roadmap runs through Matt Pocock's skills (github.com/mattpocock/skills): `/grill-with-docs`,
`/to-spec`, `/to-tickets`, `/implement` or `/implement-spec`, `/tdd`, `/code-review`, `/triage`.

### Issue tracker

Issues and specs live in GitHub Issues on k-electron/k-factory, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Conventions

The repo holds only product: source, config and docs. Machine-local files (runtime data, logs,
`.runtime/`, `.env*`, build output, editor and agent state) stay out of git, so when a change
introduces a new kind of one, update `.gitignore` in the same change.

Never put real hostnames, tailnet names, logins, emails or personal paths in issues, PRs,
commits, docs or screenshots. Use placeholders such as `<your-host>.<tailnet>.ts.net` and
`you@example.com`.

Build and test locally before pushing (`pnpm check`, and `pnpm test:e2e` for UI changes).
GitHub CI runs only on pull requests to `main` and on `main`.

Every UI change is checked on a phone-sized screen first.

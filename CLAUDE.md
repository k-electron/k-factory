@AGENTS.md

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on k-electron/k-factory, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`, which also lists every other label in use; how they are set is in `docs/agents/builders.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### UX

Every step that touches the UI follows `docs/ux-principles.md` and `docs/design-language.md`: the grill names the Intents first and each Intent's Storyboard in `docs/storyboards/` changes before its screens (ADR 0048), the spec has a UX section, tickets name their UX checks, and review blocks on a violation. Each control is chosen from what the Owner is trying to do, by the UI choice check. See `docs/agents/ux.md` (ADR 0030, ADR 0047, ADR 0048).

### Docs

A change that alters what a reader of the docs would see or do ships its docs in the same PR: the grill names them, the spec has a Docs section, tickets name their docs or say "no docs" and why, the PR body has a Docs line, review blocks a change without its docs, and the merge clears up its branch and worktree in the same step. See `docs/agents/docs.md` (ADR 0049).

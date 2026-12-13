# k-factory

k-factory is a web app, reachable only on the owner's tailnet, that drives the Claude Code TUI
through a Pipeline of Stages for Ideas in Workspaces on the owner's Mac. See `VISION.md`.

**Read `PRINCIPLES.md` first.** Every change follows the owner's twelve principles. Only the
owner adds to or changes them.

This project uses pnpm, from the checkout's own toolchain: `scripts/bootstrap.sh`, then
`. scripts/env.sh` (see `CONTRIBUTING.md`).

## Workflow

All work runs through Matt Pocock's skills (github.com/mattpocock/skills), in this order:
`/grill-with-docs`, `/to-spec`, `/to-tickets`, `/implement` or `/implement-spec` (driving `/tdd`),
`/code-review`, then a pull request into `main`; `/triage` sorts incoming issues. Nothing goes straight to
`main`. The skills'
per-repo setup is in `CLAUDE.md` under "Agent skills".

## Conventions

The repo holds only product: source, config and docs. Machine-local files (runtime data, logs,
`.runtime/`, `.env*`, build output, editor and agent state) stay out of git, so when a change
introduces a new kind of one, update `.gitignore` in the same change.

The repo is public. Never put real hostnames, tailnet names, logins, emails or personal paths in
issues, PRs, commits, docs or screenshots, and call the person "the Owner": the rules and
placeholders are in `docs/agents/docs.md` (Public text).

Build and test locally before pushing: the pre-push hook runs `pnpm check:changed` for each pushed commit, the blast-radius plan of what it changes since its merge base with `origin/main` (lint, typecheck with any code, the unit tests it can affect, only the browser specs it touched; a docs-only push runs lint alone, and a push that only deletes branches runs nothing). It runs in one of `KF_LOCAL_SLOTS` (2) local slots, so parallel worktrees take turns; work in a worktree of your own, since runs in one checkout share `dist/web` and `test-results/`.
The merge gate on each pull request is GitHub CI: CI's `check` and OSV-Scanner's `scan` pass on its head commit; `pnpm pr:gate <PR>` waits for that verdict and exits 0 only on a pass. Merge only after it does. Both run again on `main` after the merge (`CONTRIBUTING.md`, ADR 0051).

Every UI change is checked on a phone-sized screen first. Every UI change also follows `docs/ux-principles.md` (the UX philosophy) and `docs/design-language.md` (tokens, which shadcn component for which job, patterns and voice). A spec that touches the UI states each feature's job, how often it comes up, its context and what a mistake costs, then the principles and patterns that place it; an existing component is never the reason (ADR 0028), and each control comes from the design language's decision guide, by its action and the size of its set as it grows (ADR 0047), on a step of the Storyboard of the Intent it serves, which is designed before its screens (`docs/storyboards/`, ADR 0048). UX is decided at the grill and checked at every step after it, as `docs/agents/ux.md` sets out (ADR 0030).

A change that alters what a reader of the docs would see or do ships its docs in the same PR, from the grill to the retro, and a merge clears up its branch and worktree in the same step, as `docs/agents/docs.md` sets out (ADR 0049).

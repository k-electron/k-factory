# k-factory

k-factory is a web app, reachable only on the owner's tailnet, that drives the Claude Code TUI
through a Pipeline of Stages for Ideas in Workspaces on the owner's Mac. See `VISION.md`.

**Read `PRINCIPLES.md` first.** Every change follows the owner's twelve principles. Only the
owner adds to or changes them.

This project uses pnpm, from the checkout's own toolchain: `scripts/bootstrap.sh`, then
`. scripts/env.sh` (see `CONTRIBUTING.md`).

## Workflow

Work runs through Matt Pocock's skills (github.com/mattpocock/skills), on one of three routes
sized by the Owner's rule: a small, tightly scoped change that leaves no room to overengineer goes the direct route; work the size of a feature goes through the grill flow; larger, more complex work goes through wayfinder.

- **Direct:** an issue, then `/tdd` (a Red commit before each Green), `/code-review`, a pull
  request with its docs and its retro. The Owner: In practice the direct route is only worth using to fix something the feature development process missed or got wrong, or for something like a config change. Direct skips the grill, nothing else: every UI and UX rule below still
  holds.
- **Grill flow,** for a feature: `/grill-with-docs`, `/to-spec`, `/to-tickets`, then
  `/implement` or `/implement-spec` (driving `/tdd`), `/code-review` and a pull request per
  ticket.
- **Wayfinder,** for larger and more complex work: `/wayfinder` maps it as decision tickets and
  resolves them one at a time.

`/triage` sorts incoming issues and labels each with its route (`size:direct`, `size:feature`,
`size:large`). Nothing goes straight to `main`. The skills' per-repo setup is in `CLAUDE.md`
under "Agent skills".

How the work is run:

- **Grills run without the Owner.** The agent answers each question from `VISION.md`,
  `PRINCIPLES.md`, the docs and the ADRs, and lists its calls in a "Calls" section of the PR.
  Only a monumental decision is escalated: the agent stops and asks the Owner.
- **Work runs in parallel at three levels:** local checks beside GitHub CI; unrelated work in
  separate worktrees, one per branch; and one `/implement-spec` agent per ticket. Two grills that
  would decide the same thing are flagged and settled before both start.
- **A retro after each merge,** in `docs/retros/<issue>-<slug>.md`, in the same PR
  (`docs/retros/README.md`).
- **File a ticket only when a finding would affect real use:** something the Owner would hit
  on a phone, data loss, a broken flow, or a likely failure. Note obscure edge cases in the
  retro and drop them. The Owner: every retro will always raise some findings, so judge which ones would actually affect the experience and which are edge cases so obscure they will never occur.
- **One ordered roadmap:** `docs/roadmap/order.txt`, one line per issue, with
  `ROADMAP.md`'s tables drawn from it by `pnpm roadmap`, lists every open issue in the order it is done, each with one `type:` label
  and one `phase:` label (`phase:now`, `phase:next` or `phase:later`). How issues are filed, linked and ordered, and
  how work runs in parallel, is in the builders guide, `docs/agents/builders.md`; every label in
  use is in `docs/agents/triage-labels.md`.
- **Report only checkable state:** a PR's number, its head commit and its CI verdict, never an
  intention such as "pushing now".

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

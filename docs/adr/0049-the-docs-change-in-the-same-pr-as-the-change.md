# 49. The docs change in the same PR as the change they describe

From the grill of 12 Dec 2026 (`docs/grills/2026-12-12-public-docs.md`). Three calls there
are the Owner's; their defaults stand until the Owner answers.

The repo went public on 12 Dec 2026. The Owner asked for a README fit for a public repo
and a user guide, then: once all of these artifacts are published, they must be kept current alongside development, not updated afterwards as a separate exercise. Docs written once and patched
later drift the way the UX did before ADR 0030: each change is right on its own and the pages
describe an app that no longer exists. Then the Owner added: branch and worktree cleanup should also become a standard task done alongside each change, not later. Merged branches and their worktrees had been left for a
later sweep, and piled up the same way.

## Decision

A change that alters what a reader of the docs would see or do ships its docs in the same PR:
the README, the user guide (`docs/guide/`), `docs/setup.md`, `docs/recovery.md`,
CONTRIBUTING.md and the docs screenshots (`docs/screenshots/`). A change with nothing to say
says "no docs" and why. No ticket or PR exists only to bring the docs up to date with another.

As ADR 0030 does for UX, every step carries it, from `docs/agents/docs.md`, which `CLAUDE.md`
and AGENTS.md point every session at:

1. The grill names the docs the change touches.
2. The spec has a **Docs** section: each page and screenshot that changes, and the words for
   anything new, in the glossary's terms.
3. Each ticket's acceptance criteria name its docs changes, or "no docs" and why.
4. The PR body's Evidence has a **Docs** line, and `.github/pull_request_template.md` carries it.
5. Review blocks a change without its docs, or with docs that are now untrue, as a hard
   violation. The Spec reviewer checks the Docs section like any requirement.
6. The checks a machine can make run in `pnpm check` and `check:all`, so on every push, in
   `pnpm ci:local` and in CI:
   - the docs screenshots are Playwright visual baselines, made by `pnpm docs:screenshots` from
     the seeded e2e harness, so a UI change that alters a pictured screen fails until they are
     made again in the same PR;
   - every screenshot is shown by a page and under its size limit, every image a page shows
     exists, and every relative link and anchor resolves;
   - no tracked text names a real host, tailnet, login, email or personal path.
7. Each retro asks whether the docs drifted, and a drift a machine could have caught gets a
   check in the next PR. It also asks whether the branch and worktree went with the merge.

The same holds for clearing up: deleting a merged PR's branch, on GitHub and locally, and
removing its worktree happen with the merge, as one step, never as a later cleanup. GitHub
deletes a merged PR's head branch itself (the repo's delete-on-merge setting is on), so the
in-tandem step is removing the worktree and the local branch.

The guide is organised by the Owner's Jobs (`docs/ux-principles.md`, Strategy), and its
pictures come only from the seeded harness, never from the Host.

## Considered Options

- **A docs pass before each release, or a docs ticket after each feature.** It is the follow-up
  exercise the Owner ruled out, and k-factory has no releases: `main` reaches the Host within
  the hour.
- **A periodic sweep of merged branches and worktrees.** It is the same follow-up exercise,
  for clearing up: until the sweep runs, a stale branch or worktree reads as work in flight.
- **Screenshots taken by hand.** They go stale silently and can carry real Workspaces and paths
  into a public repo.
- **A check that fails when UI code changes without a docs change.** Most UI changes need no new
  words, so it would cry wolf; whether the words are still true stays with review.
- **Generated reference docs only.** They say what exists, not how to get a job done, which is
  what the guide is for.

## Consequences

- The merge gate is moving to GitHub CI on pull requests, which another change records; where
  this ADR says `ci:local`, read the gate that change sets.

- Specs grow a Docs section and PRs a Docs line. Open specs and tickets get theirs before their
  next ticket starts.
- A UI change that alters a pictured screen carries new pictures, so the PR shows its visual
  change in the diff.
- The comparison runs on Linux only, where `ci:local` and GitHub CI run; the Host's Update runs
  `pnpm test` without e2e, so a picture never stops an Update.

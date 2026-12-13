# Retro: issue 387, every PR that closes a ticket adds its retro (this PR)

**Went well**

- The rule now checks itself: CI's `retros` job reads the PR's body for the tickets it closes and
  fails when `docs/retros/` has no retro named for one of them, and the gate's `check` job needs
  it, so `pnpm pr:gate` waits on it.
- Red first: the library's tests failed with no module, then the CI job's test failed with no job.
- The PR's body reaches the script through the environment, never pasted into the shell.
- 17 retros backfilled for tickets merged from 10 Dec on without one, each written from the
  ticket, its PR and its commits, and marked as backfilled.

**Went badly**

- Several merged PRs closed a spec's tickets together under one retro named for the spec (140,
  165, 232, 238), so "a retro for each ticket" would have failed most of the record. The rule is
  one retro per merge, named for one of the tickets the PR closes; the ticket was corrected to say
  so.
- The backfilled retros can only say what the PRs recorded; where a PR said nothing about what
  went badly, the retro says that.

**What review found**

- See the PR's Review section.

**UX drift:** none; CI and docs.

**Did the docs drift?** CONTRIBUTING's Work flow and `docs/retros/README.md` now name the check
and the file name rule. The branch and worktree go with the merge.

**Change**

- A rule the Owner sets gets a check in the PR that writes it down, so it can't lapse quietly.

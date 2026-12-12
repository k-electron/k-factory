# Retro: ticket 313, `pnpm pr:gate` waits for a PR's GitHub verdict and gates the merge (this PR)

**Went well**

- The verdict is a pure function over GitHub's own run list, so every case the gate can meet
  (pass, a failure, a cancel, still running, no run, a newer run) is a unit test, and the
  polling shell around it holds no decision.
- Run against #314, the first PR that ran CI on its pull request, it read a real failure and
  exited 1 with the link, before this PR had a run of its own.

**Went badly**

- The gate it replaces lived outside the repo, on the build box, for a day: agents gated merges
  with a script no one could review. A rule that every merge depends on belongs in the repo
  from the start.

**UX drift:** none; no screen changes.

**Change**

- A script an agent's brief depends on goes into the repo, with its tests, before the brief
  names it.

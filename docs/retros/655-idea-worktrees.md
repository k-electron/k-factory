# Retro: each Idea works in its own worktree (ticket 655)

15 Dec 2026. Grill flow: a grill (docs/grills/2026-12-15-idea-worktrees.md), then Red, Green and
two review passes.

**What went well**

- Reading Claude Code's own pages before building changed the plan for the better. Decision 650
  put worktrees under the Host's data folder; the security page says trust is kept per folder,
  so each new worktree there would have stopped the Idea's first Session on the trust dialog.
  Launching with `--worktree` from the folder the Owner already trusts avoids it, and brings
  Claude Code's own handling: `.worktreeinclude`, shared approvals, edits kept out of the main
  checkout.
- The stand-in `claude` makes worktrees as Claude Code does, so the tests run the real git
  side: two Ideas on two branches, Recover in the worktree, Finish removing only what is safe.

**What went badly**

- Recover's tests and walk wrote their changes into the Workspace's folder before the Idea's
  first Session; with the Idea's work now in its worktree they saw nothing. They now write into
  the worktree, which is what they mean.
- A fresh repo with no commit can't hold a worktree. The any-project walk caught it; the rule
  now needs a commit, and keeps the folder otherwise.
- `git rev-list --exclude` takes patterns without `refs/heads/` for `--branches`; the first try
  let Finish remove a branch with a commit of its own. The test for that case caught it.
- The pre-push hook runs the tests with `GIT_DIR` set to k-factory's own repo, and the stand-in's
  git, unlike the server's `gitEnv()`, kept it: the worktrees went into k-factory's checkout and
  the tests failed only there. The stand-in now drops those variables, with a test that sets
  them.
- CI's macOS Host job develops k-factory from an Idea's Session, which now runs in the Idea's
  worktree; its second worktree linked the packages from the Workspace's folder, where none were
  installed, so its push found no `biome`. It now links them from the folder the Session runs
  in, and checks that this is the Idea's worktree, on a real macOS Host.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
subagent tool here)

- Standards: `stopIfAsked` in `moves.ts` also settles the worktree now, so it is
  `settleSessions`; `excludeWorktrees` made its folder by running `mkdir`, now `mkdirSync`; a
  doc comment ran past the line. A test helper named `after` read to lint as a test hook. No
  smell added.
- Spec: every criterion is met, two of them changed by the grill and recorded in ADR 0061: the
  worktree is Claude Code's, in the repo under `.claude/worktrees/`, so the branch is
  `worktree-idea-<issue>-<slug>`, and `uninstall --purge` leaves worktrees in the Owner's repo
  as it leaves the agent's branches. Finish's "merged" is read as "every commit also on another
  branch or a remote", which never loses work.

**Findings that affect real use:** none to file. A worktree starts from `origin`'s default
branch, so `.env` and other ignored files are there only when the repo's `.worktreeinclude`
names them; the guide and ADR say so.

**Did the UX drift?** No: the Owner sees one new plain row, the branch, under On GitHub from the
first Session; nothing else on the sheet moves.

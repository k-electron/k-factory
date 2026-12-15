# 61. Each Idea works in its own worktree, which Claude Code makes

Every Idea's Session opened in its Workspace's folder, so two Ideas at Build at once shared one
working tree and one checked-out branch: each saw, committed or switched away the other's work.
Decision #650 gave each Idea a git worktree made at its first Session, and put it under the
Host's data folder. Grilling the build (docs/grills/2026-12-15-idea-worktrees.md) found that
Claude Code shows its workspace trust dialog in every folder it hasn't been trusted in, and keeps
that trust per folder, so a worktree k-factory made there would stop each Idea's first Session on
a dialog no hook reports.

## Considered Options

- **One Session per Workspace at a time.** Dropped: it forbids the parallel work the Owner
  asked for.
- **Switch branches in the Workspace's folder.** Dropped: it stomps uncommitted work.
- **k-factory makes the worktree, under the data folder.** Dropped: the trust dialog, as above.
- **Claude Code makes it, with `--worktree`, from the folder the Owner trusts.** Chosen.

## Decision (#655)

- At an Idea's first Session, in a Workspace whose folder is the top of a git repository with a
  commit, k-factory names the Idea's worktree `idea-<issue>-<slug>` (its id's first eight
  characters when it has no Issue; the title cut to whole words within 40 characters) and saves
  the name on the Idea. It never changes.
- Every Session of that Idea, Fresh, Continue, Carry on or from Recover, launches Claude Code
  from the Workspace's folder with `--worktree <name>`, resuming or not. Claude Code makes the
  worktree under `.claude/worktrees/<name>/` on a new branch `worktree-<name>`, from `origin`'s
  default branch after a short fetch, else the local `HEAD`, and runs the Session there.
- An Idea that already had a Session, a folder that is a repository's subfolder or has no
  commit, a folder that isn't a repository, and every Workspace Session keep the Workspace's
  folder, as before.
- k-factory adds `/.claude/worktrees/` to the repository's `info/exclude` before the first
  worktree, so worktrees never show as untracked in the Owner's checkout.
- Finish, once no Session of the Idea is running, removes its worktree and branch when the
  worktree has nothing uncommitted or untracked and every commit on the branch is also on
  another branch or a remote. Otherwise both stay.
- Recover lists and saves the worktree's unsaved work. The Idea sheet's On GitHub shows the
  branch from the first Session, plain until a pull request names it.
- k-factory never pushes; the Session's agent does. `--worktree` joins the pinned Claude Code's
  inputs (ADR 0053).

## Consequences

- The branch is `worktree-idea-41-dark-mode`, Claude Code's naming, not #650's
  `idea/41-dark-mode`.
- The worktrees live in the Owner's repository, not the data folder, so `uninstall --purge`
  leaves them, as it leaves the branches the agent pushed; Finish removes the settled ones.
- A worktree starts from the default branch, a fresh checkout: gitignored files such as `.env`
  are there only when the repository's `.worktreeinclude` names them, as Claude Code documents.
- Ending a Session from k-factory skips Claude Code's own exit question about its worktree;
  Finish takes its place.

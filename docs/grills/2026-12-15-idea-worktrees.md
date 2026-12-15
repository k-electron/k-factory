# Grill: each Idea works in its own worktree (ticket 655)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, decision 650, ADRs 0001, 0006, 0026, 0053 and 0056,
Claude Code's own pages on worktrees (`code.claude.com/docs/en/worktrees`) and on security
(`code.claude.com/docs/en/security`), and the code on `main` (`src/server/sessions.ts`,
`src/server/claude-launch.ts`, `src/server/claude-code.ts`, `src/server/recover.ts`,
`src/server/moves.ts`, `scripts/claude-code-check.ts`, `test/fixtures/fake-claude.mjs`). The
calls the agent made are marked **(call)**.

## The ticket's question

> An Idea's first Session makes the Idea its own worktree on its own branch, and every Session
> of that Idea opens there. Two Ideas build side by side, each on its branch, and the
> Workspace's own folder is left as the Owner had it.

## Questions and answers

1. **Does a worktree under the Host's data folder, as decision 650 said, open cleanly?** No.
   Claude Code shows its workspace trust dialog "when you start it in a folder you haven't
   trusted", and "trust acceptance is saved per directory" (the security page). A new folder
   under the data folder is untrusted, so every Idea's first Session would stop on the dialog,
   which no hook reports and which the Owner can answer only in the terminal. **(call)** That
   part of decision 650 is replaced: see 2.
2. **Then where does the worktree go?** Where Claude Code puts its own: k-factory launches
   Claude Code from the Workspace's folder, which the Owner already trusts, with `--worktree
   <name>`. Claude Code makes the worktree under `.claude/worktrees/<name>/` at the repository's
   root, on a new branch `worktree-<name>`, from `origin`'s default branch after a short fetch,
   else the local `HEAD` (the worktrees page, "Choose the base branch"). It copies the
   gitignored files the repo's `.worktreeinclude` names, shares the Owner's permission approvals
   and project skills, and keeps the Session's edits out of the main checkout. **(call)**
   k-factory makes no worktree itself.
3. **What is the name?** `idea-<issue>-<slug>`: the Issue's number, or the first eight
   characters of the Idea's id when it has none, then up to 40 characters of its title in lower
   case, each run of other characters one `-`. So the branch is `worktree-idea-41-dark-mode`,
   not decision 650's `idea/41-dark-mode`: Claude Code names it. The name is saved on the Idea
   at its first Session and never changes, so a renamed Idea keeps its worktree. **(call)**
4. **Which Sessions go there?** Every Session of an Idea that has a worktree name, Fresh or
   Continue, by hand, by a Move, by Carry on and from Recover. A resume passes the same
   `--worktree <name>` with `--resume <id>`, as the worktrees page says to resume a kept
   worktree's session. The Session's pane still starts in the Workspace's folder.
5. **When does an Idea get one?** At its first Session, when the Workspace's folder is the top
   of a git repository with a commit to branch from. An Idea that already had a conversation
   keeps the Workspace's folder, so Carry on finds that conversation where Claude Code saved it.
   A folder that is a repository's subfolder keeps the Workspace's folder too: Claude Code makes
   the worktree at the repository's root, and the Session would open outside the folder the
   Owner picked. A Workspace Session (Skills setup) never gets one. **(call)**
6. **Does the Owner's checkout gain files?** The worktrees live under `.claude/worktrees/` in
   it. k-factory adds `/.claude/worktrees/` to the repository's `info/exclude` before the first
   one, so they never show as untracked there, nor in Recover's list of the Workspace's changes.
   That file is git's own, local, and never committed. **(call)**
7. **What does Finish do?** Once no Session of the Idea is running, Finish removes its worktree with
   `git worktree remove` and deletes its branch, but only when the worktree has nothing
   uncommitted or untracked and every commit on the branch is also on another branch or a
   remote. Otherwise both stay, and Recover shows the worktree's unsaved work with Save to a
   branch. "On another branch or a remote" stands in for the ticket's "merged": a branch merged
   or pushed loses nothing, and a squash merge whose remote branch is deleted keeps the branch,
   which is safe. A Session still running keeps the worktree: removing a folder a Session works
   in would break it. **(call)**
8. **Why remove at all?** Claude Code cleans up its worktree on `/exit` with a prompt, but a
   Session k-factory ends gets no exit prompt, and the periodic sweep covers only background and
   subagent worktrees. Without Finish, every Idea's worktree would stay forever.
9. **What does Recover look at?** The Idea's worktree, when it has one: its unsaved work, and
   Save to a branch saves from there. A worktree that is gone has nothing unsaved.
10. **Where does the Owner see the branch?** On GitHub's rows on the Idea sheet show the branch
    from the first Session, as plain text before a pull request opens and as the PR's branch
    link after (ticket 456). The Idea API gains `branch`.
11. **Does `uninstall --purge` remove them?** No. They are in the Owner's repository, with the
    Owner's work on their branches, as the branches the agent pushes are; Finish already removes
    the settled ones. The ticket's criterion is replaced by Finish's. **(call)**
12. **Does the pinned Claude Code take `--worktree`?** The flag goes on the list of inputs (ADR
    0053), the stand-in `claude` makes a worktree as Claude Code does and refuses outside a
    repository, and CI's pinned check tries the flag.
13. **Does k-factory push?** Never; the agent in the Session does, as now.

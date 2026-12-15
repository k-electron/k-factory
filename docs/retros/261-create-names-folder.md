# Retro: ticket 261, New Workspace's Create names the folder it will use (this PR)

**Went well**

- The listing already walked each folder, so whether it is a git repo is one more look for
  `.git` per row (a folder in a clone, a file in a worktree), never a read of it. The unit test
  covers both.
- The picker kept its model, the folder shown is the one picked; the Dialog only shows that pick
  where it is acted on, on Create.

**Went badly**

- The line under Create first came and went with the folder, and the Storyboard 14 walk and the
  folder picker's shift test caught it on a phone: the full-screen Dialog's foot moved up and down
  as the Owner went between folders. The line now keeps its one line while empty, so the foot
  never moves.
- Lint ran after the first Green commit, not before; it was amended before any push.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the server keeps the listing's synchronous reads, as it already does; the picker
  reports `{path, repo}` through `onPick` rather than a second callback; a repo row joins its
  "git repo" description to the Workspace Badge's in one `aria-describedby`. Create's words are a
  pure `createWords`.
- Spec: every criterion holds. `Create “projects”` in projects, `Create “alpha”` in alpha, the
  typed Name on the Button, `FolderGit2` on repo rows, and the line under Create for a folder
  that isn't a repo, with Create still on. The before and after are in demo 131. The walk now
  takes the steps as designed.

**Calls made without the Owner**

- `FolderGit2` rather than a `Repo` Badge (the ticket offered both): a Badge beside the
  Workspace name Badge would make two Badges on one row.
- While the next folder loads, Create is off and reads "Create Workspace", since no folder is
  picked then.
- The line is cut with an ellipsis if a long folder name won't fit one line, so the foot never
  grows.

**Findings that affect real use:** none.

**Did the UX drift?** Storyboard 14's step 2 now matches its design, and its #261 gap is gone.

**Did the docs drift?** The guide's first day and onboarding pages said `Create Workspace`; both
now say Create names the Workspace, and the screenshot shows it.

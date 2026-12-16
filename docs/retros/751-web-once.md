# Retro: issue 751, three web mechanisms written once (this PR)

**Went well**

- `useGlide(root, { off })` says what the Idea sheet, Home and Settings meant: no glide while
  their sections rise. Each passed a second ref that was never attached instead.
- `useRead(load, land, fail, deps)` in `hooks.ts` holds the guarded read (a late answer never
  overwrites a newer one) that the folder picker, Recover, a conversation's page, the latest
  reply and the failed-Update notice each wrote out. The failed-Update notice now counts the
  page's returns into view and reads on each, so a slow read is dropped by a newer one, as the
  others already were.
- `runTransition` in `pageTransition.ts` holds the View Transition skeleton the page change, the
  theme cross-fade and the view change inside a sheet each repeated: set the mark on the page's
  root, run the change, take the mark off unless a newer change of its kind began.

**Went badly**

- Biome checks hook deps only on array literals, so `useRead` carries one suppression for the
  caller's deps; callers' reads are no longer checked against their deps. Each read is short and
  its deps sit beside it.
- The issue asked for `useRead(load, deps)`; the five reads land and fail differently (one keeps
  the reply already shown, one keeps the last listing), so it takes both handlers.

**What review found:** the guard specs named in the issue pass unchanged, with home-flair and
home-update-failed added; lint and both typechecks pass. The theme cross-fade now takes its mark
off only if no newer cross-fade began, as the page and sheet changes already did.

**Findings that affect real use:** none.

**Did the UX drift?** No; same motion and the same reads.

**Did the docs drift?** No doc named these. The branch and worktree go with the merge.

**Change**

- None.

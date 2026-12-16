# Retro: issue 745, store.ts split by concept (this PR)

**Went well**

- A pure move. The schema, the refusal of a database this version doesn't open and the migration
  loop now sit in `store-migrations.ts` (about 430 lines), as functions that take the database.
  The Issue diffs (`IssueRead`, `boardIssue`, `issueDiff`, `unsynced`) moved beside the sync in
  `reconcile.ts`, which was already their main reader. `store.ts` went from about 2,040 lines to
  about 1,550 and holds the Store's reads and writes.
- The one transaction helper now lives with the migrations and the Store calls it directly, so
  there is no second copy and no method that only passes the call on.

**Went badly**

- Nothing much. It was built on the branches for #742 and #744, so it waited for both to merge
  before it could ship.

**What review found:** the diff of `store.ts` adds only the two imports, the `migrate` call and
the eight `inTransaction` calls; everything else is removed lines that reappear unchanged
elsewhere. The guard tests named in the issue (store-app, upgrade, snapshots, pipeline, offline,
read-back) and flows, recovery and generic-flow pass unchanged (105 tests); lint and typecheck
pass.

**Findings that affect real use:** none.

**Did the UX drift?** No; nothing the app draws changed.

**Did the docs drift?** No doc named where these lived; the module headers say what each holds now.
The branch and worktree go with the merge.

**Change**

- None.

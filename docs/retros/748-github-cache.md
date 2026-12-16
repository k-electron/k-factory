# Retro: issue 748, one conditional-request cache for GitHub reads (this PR)

**Went well**

- The Idea Issues had their own ETag map and paging loop beside the cache every other list read
  used. Now there is one: `cachedGet` says when GitHub answered 304, and `readIdeaIssues` is
  `readAll` with `untilUnchanged`, so an unchanged first page still ends the read at once and
  costs no rate limit.
- Its rule that the first page's answer stays only once every page is read is kept: a failed
  read drops that page's answer. `forgetRead` drops every answer kept for the folder, which is
  what the sync means when what it read wasn't taken in.

**Went badly**

- `readAll` needs two signatures so that only the Idea Issues read can come back unchanged; a
  plain option would have made every other caller handle a case it never gets.

**What review found:** the guard tests named in the issue (github, offline, children,
pull-request) pass unchanged, including the one that an unchanged repo answers from its ETag
with a 304; lint and typecheck pass.

**Findings that affect real use:** pages after the first are now also read with their ETags, so
an unchanged later page costs no rate limit either.

**Did the UX drift?** No; nothing the app draws changed.

**Did the docs drift?** No doc named the two caches. The branch and worktree go with the merge.

**Change**

- None.

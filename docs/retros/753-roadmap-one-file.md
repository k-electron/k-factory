# Retro: issue 753, the roadmap order kept in one file (this PR)

**Went well**

- `docs/roadmap/order.txt` is the one order a person edits. `pnpm roadmap` ranks its lines by
  where they stand and draws `ROADMAP.md`'s tables from them; the words around the tables stay
  hand-written. Moving an item is one edit and one command.
- The roadmap test now fails, saying to run `pnpm roadmap`, when either file is out of step,
  and a second test moves a line and checks the ranks and the tables follow.
- Run on today's files, the script changed nothing: the tables it draws are the ones kept by
  hand, padding included.

**Went badly**

- Nothing.

**What review found:** the roadmap tests pass (6), with lint and both typechecks. The builders
guide, AGENTS.md, the order's header and the roadmap's own line on how it is kept now say to
edit the order and run the script.

**Findings that affect real use:** none; the Owner reads the same `ROADMAP.md`.

**Did the UX drift?** No; nothing the app draws changed.

**Did the docs drift?** Updated in this PR, as above. The branch and worktree go with the merge.

**Change**

- None.

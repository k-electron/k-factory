# Retro: issue 750, the Idea sheet split into files by concept (this PR)

**Went well**

- A pure move. The Idea sheet keeps its shell, header, section layout and fields
  (`IdeaSheet.tsx`, about 570 lines, from about 1,100). Where the Idea goes next is
  `IdeaMoves.tsx`, starting a Session (the first Session row, Open Session and its Launch
  summary) is `IdeaSessionStart.tsx`, and History with its rows is `IdeaHistory.tsx`.
- The Move-to issue (749) went first, so the Moves left as one piece with nothing threaded
  through them.

**Went badly**

- The issue put the Launch summary with the first Session row, but only Open Session draws it,
  so Open Session went to `IdeaSessionStart.tsx` too.

**What review found:** every Idea sheet phone spec passes unchanged (55), with lint and both
typechecks. `ROUTE_BUTTONS` now lives with the Moves, so the files import one way.

**Findings that affect real use:** none.

**Did the UX drift?** No; nothing that runs changed.

**Did the docs drift?** The design-language audit (docs/research) cites old `IdeaSheet.tsx` line numbers;
it is a dated record, so it stays. The branch and worktree go with the merge.

**Change**

- None.

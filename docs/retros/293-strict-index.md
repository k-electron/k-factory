# Retro: ticket 293, every built Intent has its Storyboard and its walk, and a check holds them (this PR)

**Went well**

- The set was already whole: tickets 284 to 292 had drawn and walked every built Intent, so the
  check could turn strict with no Storyboard or walk to add. The list of walks to come, empty
  since ticket 292, is gone, and with it the way to defer a walk.
- Each new rule is one line of the misfits it reports, with the file or step that fixes it, so
  a failing check says what to do.

**Went badly**

- The ticket counted eighteen built Intents and two future ones; since it was written, Intent 20
  (capture from anywhere) was built and Intent 19 (told outside the app) was dropped at the
  Owner's word. The check passes on main with nineteen built and none future; its tests hold the
  future rules with a made-up index.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: a row whose name breaks the pattern reported both that and a missing file; it
  reports only the pattern now, the one fix. The interface lost its `walksToCome` field rather
  than keeping an always-empty one (Speculative Generality).
- Spec: the check fails a built Intent with no Storyboard or no walk, and passes on main; a
  future Storyboard passes without a walk and is marked by its section; a walked future one
  fails until its row moves up. `docs/agents/ux.md`'s Checks section names the strict check.

**Findings that affect real use:** none to file.

**Did the UX drift?** No: a check, no screen.

**Did the way through drift?** No.

**Did the docs drift?** The Storyboard index's notes and `docs/agents/ux.md`'s Checks section
change with this PR; #293 leaves the order.

**Cleared up with the merge:** the branch and its worktree go with the merge.

**One change for next time:** when a ticket counts things in the repo, count them again before
building, since the repo moves under an open ticket.

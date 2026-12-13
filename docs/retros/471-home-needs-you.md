# Retro: issues 471 and 472, Home opens on what needs the Owner (this PR, for #177)

Grilled in `docs/grills/2026-12-13-home-needs-you.md`; both tickets in one PR, the second
blocked by the first, each test-first.

**Went well**

- #172's counting module and `alphaAndBeta` carried most of it: the rows sit beside
  `needsYouByWorkspace`, and the phone e2e and the walks use the same world.
- Triage's item 7 (five tickets on Home's cards) was settled in the grill and in one comment on
  each neighbour before any code, so #350, #364, #260 and #358 can start without a clash.
- Answer's place and word now come from one function each, shared with the Idea sheet's Session
  row, so #178 changes one place.

**Went badly**

- The first Green pressed the stretched Answer Button under a finger (`decor-press` on it). Its
  pseudo-element covers the row, and the page change counted it as a layout shift of 0.008;
  Storyboard 3's walk caught it. Pressing the row as a whole, as a card does, fixed it.
- `canCarryOn` lived beside the Session hooks in `ending.ts`, which reads Device storage on
  import, so the pure rows module couldn't be unit-tested until it moved to `carryOn.ts`.
- The Red e2e guessed the Session page's address as `/terminal/`; it is `/s/`. Corrected in
  Green and said so in the commit.
- Under a load average of 12 to 16, Storyboard 3's Home-to-Session move blocked 115 to 135 ms in
  some local runs. Measured at rest, the move from Home and from the sheet both block 20 to 60 ms;
  GitHub CI is the gate.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
subagent tool here)

- Standards: no hard violation. Smell (Duplicated Code): "Skills setup" is now written in three
  places (page title, Session TopBar, Home's row); left, since a shared name touches the Session
  page another track is changing, and a later ticket can gather it. The row takes the whole
  `AppState` for a Flow and a Stage lookup (Feature Envy, mild); left, as the board's chips do the
  same.
- Spec: every criterion of 471 and 472 is met. #177's "running Sessions" on the card and "Missing
  in attention words" are not built, by the grill's questions 11 and 12 (Storyboard 1 draws no
  running count; #182 owns the colour). The Storyboard's "3 min ago" is dropped: the Host keeps no
  time for when a wait began. #177's demo is owed outside the repo.

**UX drift:** the default-Button rule held by stepping `+ Workspace` back to outline while a row
shows, the same move Add Idea makes beside a chip's Answer; 3.8 now says so until #260.

**Way through:** Storyboard 3's as-built walk drops from 4 taps to 2; Storyboard 1's outcome
"which Sessions need me" takes 0 taps, its walk staying at 3 for what moved (#350).

**Did the docs drift?** Design language 3.8, the guide's Check and first-day pages, Storyboards 1,
3 and 11, and the home and capture screenshots change in this PR. The branch and worktree go with
the merge.

**Change**

- Put `decor-press` on the element whose box is the target, never on a Button whose pseudo-element
  stretches over a row.

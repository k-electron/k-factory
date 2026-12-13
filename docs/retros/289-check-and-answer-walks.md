# Retro: ticket 289, Storyboards 1 to 4 are walked on a phone (this PR)

**Went well**

- Ticket 284's helper took four Intents with only two small additions, both shown failing in
  its own test first: a step that types into a field (no tap), and a landing read from the Host
  once the setup has made the board or Session it lands on, since their ids are made up each run.
- The made-up world each Storyboard was drawn with (alpha and beta, "Share sheet" Waiting at
  Grill) now lives in one file the other walks reuse, so a walk is its steps and little else.
- Every as-built count in the four Storyboards held: 4 taps to catch up, 2 to watch a Session,
  6 to answer a Waiting one on the recommended option, and 5 for a plain turn and a dialog turn
  in a talk; #400 (merged while this was built) made moving on after it 2 taps, not 3.

**Went badly**

- The first walks named Send as the Reading view's default while a Session waits; the app makes
  Answer in terminal the default then, as Storyboard 3 draws it. The Storyboard was right and the
  walk was wrong, so reading the step's Primary row before writing the step saves a run.
- A Move lands in the Terminal view, where its Prompt waits, not in the view the Owner last
  chose; Storyboard 6 says so, Storyboard 4 only points to it, and now says so too.
- WebKit isn't installed on the build box, so the iPhone walks run only on GitHub, as in 284.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: walks 1 and 3 repeat their first three steps; kept, since each walk reads as its
  own Storyboard and the two will part as their gaps close (#177, #178). The world's
  `sessionOf` waited on any slash in the pane; it now says it waits for the Prompt.
- Spec: the helper change is outside "only these walks' files"; the ticket allows it when said
  on the ticket and made once, and it is made here for 290 to 292 as well. Walk 3's last step
  can't see that the Session runs again in the Terminal view (nothing there says Waiting as
  built); that is the TopBar's mark, #262, and Waiting's end is held by its own spec.
- The outside review grades the pictures from a fresh context, later: the pictures and the
  Storyboards are kept outside the repo for it.

- The way out of a talk, Up and then a Route, failed §1.6 in some runs: Up drew the board and
  the sheet in one frame of 140 to 255 ms (#422), and the sheet redrew for the new Stage while
  the Move left it, a shift of 0.35 (#419). Both are filed; that leg joins Storyboard 4's walk
  once they close, rather than this PR fixing another track's page change. #419's fix is PR #420.

**UX drift:** two new gaps, #419 and #422, on the move out of a talk. Otherwise the walks met
the gaps the Storyboards already name (#172, #177, #178, #179, #257, #262). The Reading view drew an empty bubble for the stand-in's empty answer line,
which real Claude Code doesn't write, so it isn't filed.

**Way through:** Storyboards 1 to 4 now say what their walks walk, and Storyboard 4's dialog turn
counts 3 taps on the recommended option.

**Did the docs drift?** The Storyboard index says a step can type and a walk can land where its
setup made something. The branch and worktree go with the merge.

**Change**

- Before writing a walk's step, copy its primary from the Storyboard's Primary row, not from
  what the page seems to want.

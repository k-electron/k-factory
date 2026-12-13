# Retro: ticket 292, Storyboards 14 to 17 are walked on a phone (this PR)

**Went well**

- No helper change: the walk helper as 289 to 291 left it took four more Intents as they are.
- Tuning k-factory (Dark, 2 taps) walks whole, and Shaping the Pipeline walks to the Prompt
  edited (3 taps), every move held to §1.6.
- With these, every built Intent has its walk: the index check's walks-to-come list is empty.

**Went badly**

- Three of the four walks stop early. Create lands on a board with two default Buttons, the offer's
  Set up and Add Idea (#355), so Set up a Workspace stops in the Dialog. Opening Workspace
  settings blocks one frame for 110 to 210 ms on an idle machine (filed #430), so Tune a
  Workspace stops on the board, before its first tap. Close in the Stage editor returns to the list
  scrolled to Review, where New Stage's Add Stage, a default Button, sits whole in a Pixel 7's
  first screen and cut at the 390 px iPhone's edge (#359), so the first CI run failed on WebKit
  and Shape the Pipeline now ends in the editor. Walking only the local Pixel 7 hid it.
- The offer to set up Matt's skills shows only where the setup skill is on the Host; the first
  run of walk 14 had no offer and no Set up. The world now puts the skill there for the walks
  that need it.
- Home with no Workspace shows two defaults (#260), so walks landing on Home seed two Workspaces,
  as the Storyboards were walked.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the world's skill install repeats the skills setup spec's helper; kept apart, since
  the spec's is local to it and the walks' sits with the other made-up world. Walk 15 holds one
  step and no tap; kept, so its file pairs with its Storyboard and its note says what lets it on.
- Spec: walks hold their as-built budgets up to where they stop, each Storyboard naming why.
  Storyboard 15's moves said the sheet had no address; since #421 it has, corrected, and Storyboard
  16's step 4 names the Add Stage default met after Close.
- The outside review grades the pictures from a fresh context, later: the pictures and the
  Storyboards are kept outside the repo for it.

**UX drift:** #430, linked from Storyboard 15's Gaps table.

**Way through:** Storyboards 14 to 17 say what their walks walk, and where each stops and why.

**Did the docs drift?** No index change was needed. The branch and worktree go with the merge.

**Change**

- When a walk's place depends on what the Host has (a skill, a Workspace), read the place's
  server rule before seeding: the Storyboard's world may hold more than its words say.
- A walk whose last step lands on a scrolled list is read at 390 px too before the push, since
  WebKit's iPhone runs only in CI.

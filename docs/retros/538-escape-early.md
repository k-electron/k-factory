# Retro: issue 538, an Escape pressed before the Stage list took focus

**What it was:** in WebKit, the Workspace Overrides test reopened "Override a Stage" and pressed
Escape at once. The issue said the list stayed open after a pick. The diagnostic branch showed
something else. The pick closes the list in every run. What failed, four runs in eight, was the
Escape. In every failing run it was pressed while the list was still drawing in
(`data-starting-style`), with focus still on the trigger. WebKit moves focus to the list's filter a
frame later, and a key pressed before then never reached the list. In every passing run the filter
already had focus. Nobody presses Escape within a frame of tapping a button, so the app is
unchanged.

**What changed:** the test waits for the filter to have focus, which is when the list takes keys,
then presses Escape. It runs on the iPhone again.

**Also here, issue 551:** main went red after PR 549 on Storyboard 13's dark walk. That failure
and the two iPhone failures (issues 552 and 553) came from neither PR. The walk found no note to
settle. The gh call log showed a sync still reading when the setup changed the notes, so it had
queued its own write of them. That write ran once GitHub was back, before the setup's last sync
read, and it overwrote the Issue's new body. The setup now syncs once more before GitHub goes
silent. Locally the walk failed 5 times in 50 before the change and passed 60 of 60 after. In use,
the same race needs a board edit and a GitHub edit within one sync of each other, and then the
later write wins, so the app is unchanged.

**What went well:** logging the keydown's target and the list's state at the press named the cause
in one diagnostic run.

**What went badly:** the issue named a cause (a list left open after a pick) from the page as it
stood when the test ran out of time, not from what happened before.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the wait names the state a person sees, the filter focused, and needs no timeout.
- Spec: the test checks the same steps. One wait was added before the Escape and nothing was taken out.

**UX drift:** none; the app is unchanged.

**Did the docs drift?** No guide covers the test. ROADMAP.md and `order.txt` change together; issue
542 leaves them, closed by PR 549. The worktree goes with the merge.

**Change**

- A setup that takes a service away first lets everything on its way to it land.
- Before a key, wait for the element that takes it to have focus, the way a person waits for the
  caret.

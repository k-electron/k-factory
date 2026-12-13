# Retro: ticket 355, Skills setup says it is running and when it is done (this PR)

A direct ticket on Storyboard 14, steps 3 and 4, and Storyboard 15's outline Set up.

**Went well**

- Extending Storyboard 14's walk through Create, Set up and Enter found a shift the ticket didn't
  name: Skills setup's Session page drew its TopBar before the state had the Session, then
  added the More menu and narrowed the title. Set up's history entry now names the Workspace, as a
  Move's names its Idea (ticket 189), so the TopBar is whole from its first frame.
- The two faces of the offer share one grid cell, so its height holds as the words change; the
  e2e measures it both ways, as setup starts on another Device and as it ends unfinished.

**Went badly**

- The hidden face was first `invisible`, which the motion recorder caught as a transition of
  `visibility`; it is see-through and inert now. Playwright counts a see-through element as
  visible, so the tests find the face that shows by its `aria-hidden="false"`.
- One unrelated notice-anatomy test failed under the parallel load (tmux pane gone) and passed
  alone.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. Kept: the Workspace and its Sessions travel together through four
  small functions (a Data Clump, judged too small to bundle); the two faces repeat the notice's
  button row, each with its own words.
- Spec: the five criteria hold. Not asked, kept as calls: Workspace settings' row also says
  "Skills setup is running" with Open Session while it runs (the same recognition-over-recall
  reason as the board's), and the Session page reads its Workspace from the history entry.
  Open Session takes Home's words (`answerWords`), so it reads Answer while setup is Waiting.

**UX drift:** none; the offer, the board and the sheet now match the Storyboards.

**Way through:** Storyboard 14's steps 3 and 4 and its walk are as designed apart from #260, #261
and #262; Storyboard 15's sheet has no default.

**Did the docs drift?** The guide's first day and Configure, Storyboards 14 and 15 and design
language 3.2 changed in this PR. The branch and worktree go with the merge.

**Change**

- When a walk goes on to a page that a tap opens, check that page's first frame has what the
  state brings later: a history entry can carry what the page needs to draw whole.

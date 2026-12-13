# Retro: ticket 432, capture an Idea from Home (this PR)

**Went well**

- The grill (#369) answered its two named questions from what was already there: the step
  mechanism the New Workspace Dialog uses gives the capture its Back for free, and `/capture`
  already reads as Home, so the address model and `route.ts` stay untouched.
- One way to add an Idea now serves the board's field and the Dialog: the draft, the Host wait,
  the Callout and the Device's last-added Workspace are written once.
- Storyboard 20's walk from Home passed at its budget (2 taps) on the first green run, every move
  held to §1.6: anchoring the Dialog at the top on a phone, with the added list under its buttons,
  means each add grows it downwards and shifts nothing.

**Went badly**

- Storyboards 14 and 20 were drawn the same day and both claimed Home's one free TopBar slot; the
  clash surfaced only when reading #260's thread. The grill settled it by frequency (principle 4)
  and reshaped #260, but two Storyboards of one wave should be read against each other's places.
- The offline spec first lost the Host before Home had loaded, so the page never drew; it waits
  for Home now.
- A neighbour spec (Back after creating a Workspace) fails about one run in four on main too;
  filed #443 rather than retried.
- CI caught what the local runs missed: Add Idea arriving with the first Workspace pushed
  `+ Workspace` and Settings aside, a shift the empty state's spec measures (0.0015 against
  0.001). The button now keeps its place unseen while there is nowhere to add.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the field, Select, Done and Add Idea were 36 px on touch where §1.4 asks 44, and
  the Select's own default height outranks `pointer-coarse:h-11`, so the touch rule names it;
  the Flow picker has the same bug (filed #446). The Spinner's own label renamed the button
  "Loading Add Idea"; it is hidden now, with `aria-busy` saying so. Both fixed test-first.
  `AddedChip` repeats part of the board chip's face (judgement call, kept: the board chip is a
  drag source, this one is not).
- Spec: the slow add's Spinner (the Storyboard's Loading branch) was untested; tested now.
  `+ Workspace` moved before Settings, a step outside the ticket, to keep the two pluses apart
  until #260.

**UX drift:** Home's TopBar shows `+ Workspace`, Settings and Add Idea until #260 moves New
Workspace under the cards; the two pluses are kept apart by Settings meanwhile.

**Way through:** Storyboard 20's steps are built from Home as drawn; its Gaps table names #433,
#434 and #260.

**Did the docs drift?** The guide's Capture page, Storyboards 14 and 20, the index and the Home
screenshot change in this PR, with a new picture of the capture. The branch and worktree go with
the merge.

**Change**

- When a grill places a control in a shared bar (a TopBar, a foot band), read every open
  Storyboard and ticket that places one there first, and count the slots.
- A control that comes and goes with the state runs the specs of the state change it rides on
  (here the first Workspace's) before pushing, not only its own.

# Retro: ticket 358, a deleted Workspace's card leaves Home where the Owner can see it go (this PR)

**Went well**

- The glide already knew how to fade something that went. An element marked as a ghost is
  copied where it was, pinned, and faded at `close` while everything around it slides. So Home
  only had to draw the deleted card as such a ghost for the page's first frames, then drop it.
- The delete passes Home the state it took the Workspace from, so the leaving card has its own
  name, counts and picture. The note lives in memory only, so a reload can't find it.

**Went badly**

- The first run of the layout-shift test measured nothing. Its window began before a `goto`,
  and the new page didn't have the observer. The navigation now comes before the window opens,
  and only the delete's tap is inside it.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the card is now its own `WorkspaceCard`, used for the live cards and the leaving
  one, rather than a second copy of its markup. Home's rise is skipped when it arrives from a
  delete, because the page is already drawn there and a glide can't run under a rise. A Host
  whose state still holds the deleted Workspace for a moment can't bring its card back: Home
  leaves out what it saw deleted.
- Spec: every criterion has a test. The card is seen leaving and the next glides up, with
  layout shift under 0.001 and only opacity and transform animating. Under reduced motion it
  only fades. Home opened any other way, or reloaded, draws none. Storyboard 15's walk passes
  at its budget.

**Calls made without the Owner**

- Deleting the last Workspace shows the first run's empty state as before, with no leaving
  card: there is no list for it to leave.
- The note is kept for 5 seconds at most, so an arrival at Home long after a delete can't take
  it.

**Findings that affect real use:** none.

**Did the UX drift?** Storyboard 15's step 4 now matches its design; its #358 gap is gone.

**Did the docs drift?** No guide page describes how Home draws after a delete (the ticket says
so); the order and ROADMAP.md lose #358.

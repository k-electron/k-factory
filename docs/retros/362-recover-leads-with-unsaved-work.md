# Retro: ticket 362, Recover leads with unsaved work and keeps the Idea's colour (this PR)

**Went well**

- Storyboard 12 had drawn steps 2 and 3, so this went direct. The pane now puts **Unsaved work**
  first when the folder has anything uncommitted, its files in a `shade-inset` well that scrolls
  inside eight rows, so `Save to a branch` is in the first screen with 25 files and three
  conversations. A clean folder is one line under the conversations.
- The header takes the same wash as the Idea's details (`washOf`), so going into Recover keeps
  the Idea's colour, light and dark; the spec compares the two headers' computed backgrounds.
- A conversation whose Session still runs offers **Open Session** at its page's foot, from the
  `ended: null` and `sessionId` Recover already reads: no new API.

**Went badly**

- The walk's new fork found a real move fault: the saved line was shorter than the Button it
  replaced, so the section under it jumped (§1.6 rule 3). It now fades in at the Button's
  height.
- A walk matches names whole, and a conversation's row is named by when it was seen too, so the
  walk's target takes a pattern now, and a nameless status line is found by its words.
- While the conversation's page reads what it is, the foot can't know whether to offer Carry on
  or Open Session; it keeps Carry on's place, unpressable, until the read lands, and offers
  Carry on if the read fails.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the well was a `div` around the list with a test-only data attribute; the list is
  the scroller now. The Recover header reuses `washOf` through a prop rather than a second copy.
- Spec: each acceptance line has its phone spec, and Storyboard 12's walk passes at its budget
  (4 taps from the board, 3 for the save fork). The header on `shade-band` and the sheet's
  `shadow-overlay` stay with ticket 283, as the Storyboard's gaps say.

**Findings that affect real use:** none new. The Session page's ways into Recover (More,
Recover…, and the notice) aren't walked yet; they work and have their own specs.

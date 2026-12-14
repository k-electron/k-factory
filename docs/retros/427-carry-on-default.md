# Retro: ticket 427, an Exited or Stopped Session's page has Carry on as its one default Button (this PR)

**Went well**

- The fix the ticket named was one line: the Compose field's Send is outline while Claude Code
  isn't running, as it already was while the Session is Waiting.
- Storyboard 11's new Carry on walk earned its place at once. With Send fixed, it found that
  Carry on's move shifted the page, and the shift came and went between runs. A probe that logged
  each layout shift and what moved showed two causes:
  - The old Session closes while the new one opens, so the old page's Exited notice went and the
    page moved up 156 px before the new page took its place.
  - The new page drew its TopBar without the Idea for a frame, since it didn't know the new
    Session yet.

  The page now keeps its notice once Carry on is pressed, letting it go only if Carry on fails, as
  it already did for a Close from the page. Carry on also passes the Idea, so the new page names
  it from its first frame, as Skills setup's open does.

**Went badly**

- The shift was there before this ticket. Nothing caught it, because no walk went through Carry
  on: Storyboard 11 left that fork out while gap 427 stood. A gap that keeps a walk from being
  written also hides whatever else is wrong on that way through.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: Carry on from the Idea's sheet and the Session row passes the Idea too, so every
  Carry on opens its page the same way, and the Idea's title carries to the new page's TopBar
  (ticket 189). The held notice is state set on the press, not a ref read during render.
- Spec: the two acceptance criteria hold. Phone e2e checks an Exited and a Stopped Session's page
  show one default Button, Carry on. Storyboard 11's Carry on walk passes at 2 taps (Carry on,
  then the key row's Enter on the typed Prompt), and the Gaps table drops the row.

**Findings that affect real use:** the shift on Carry on, fixed here.

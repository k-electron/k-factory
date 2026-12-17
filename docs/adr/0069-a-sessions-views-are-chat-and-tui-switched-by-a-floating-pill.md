# 69. A Session's views are Chat and TUI, switched by a floating pill

Ticket 141 gave a Session two views, the Chat view and the TUI view, and ticket 262 put
their switch in words in a band at the foot of both views, full width, where the thumb rests. The
Owner said the views are closer to a chat interface versus a TUI and that the band takes up too much permanent space when a floating toggle somewhere would do. The grill is
[2026-12-17-chat-and-tui-views](../grills/2026-12-17-chat-and-tui-views.md).

## Considered Options

- **Keep the band.** Dropped: it costs a row of the screen on every Session, always.
- **One floating button that goes to the other view.** Dropped: it doesn't show which view this
  is.
- **The switch in the TopBar's actions.** Dropped: a phone's TopBar has no room beside its meters
  and More, and the Owner asked for a floating toggle.
- **A floating pill at the bottom right.** Dropped: it would cover the Chat view's Go to latest
  and the right end of the TUI's input box, the lines that matter most.
- **A floating pill at the top right, under the TopBar.** Chosen.

## Decision

- The views are the **Chat view** and the **TUI view**; the switch says Chat and TUI. A Session's
  address names them `?view=chat` and `?view=tui`; `reading` and `terminal`, in an old address or
  a Device's stored choice, still open the same views.
- The switch is a ToggleGroup in a small pill on the raised shade, floating at the top right of
  the Session under the TopBar, the same place in both views and on every Device. A notice at the
  top pushes it below the notice. With the on-screen keyboard up it goes in either view, as the
  TopBar does. The chosen segment's fill glides on a switch, and cross-fades under reduced motion.
- The band and its row go.

## Consequences

- On a phone the switch is a reach for the thumb; the choice is remembered per Device, and V
  switches on a keyboard.
- The pill covers the top right of the oldest lines in view, in either view.
- So a live Session's Chat view keeps room at its top for the pill: the first turn and a
  Try again are never under it. The TUI view's top lines stay covered at their right end.
- Ticket 262's foot band is replaced; its rule that a switch never resizes the Session holds.

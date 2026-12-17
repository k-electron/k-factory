# Grill: a Session's Chat view and TUI view, and a floating view switch

17 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: no answer
needs the Owner's judgement. The ask, summarized: that the Reading versus Terminal split is really a chat UI versus a TUI, and that the toggle control takes up too much permanent room when a floating toggle placed somewhere would do; grill it and fix it, knowing this means regenerating some README and user guide content. Every answer is the agent's, from the design language (intent first, the right shadcn
component, motion that fits) and ADR 0049 (docs change with the change). The calls the agent made
are marked **(call)**. The decision is [ADR 0069](../adr/0069-a-sessions-views-are-chat-and-tui-switched-by-a-floating-pill.md).

## Questions and answers

1. **What are the two views called?** The **Chat view** and the **TUI view**, as the Owner put it:
   one shows the conversation as a chat, the other is Claude Code's own terminal UI. On screen the
   switch says **Chat** and **TUI**. The glossary had "chat" on its avoid list for the Reading
   view; the Owner's own words outrank it, and "Reading view" and "Terminal view" move to the
   avoid list. "Terminal" still names the terminal itself, the xterm that draws the TUI.
2. **What gets renamed?** **(call)** Everything that is read today: the UI's words, the glossary,
   the design language, the guide, the README, the storyboards, the ADRs' words for the views,
   code names and test names. Retros, grills and research notes are records of their day and keep
   the words they had.
3. **What about addresses and what a Device remembers?** **(call)** A Session's address says
   `?view=chat` or `?view=tui`. An old address with `?view=reading` or `?view=terminal`, and a
   Device's stored choice from before, still open the same view: nothing the Owner saved breaks.
4. **What is the switch for, from its intent?** Choosing how to look at the same Session, a
   choice each Device remembers (ticket 146), so it is made now and then, not all the time. It
   needs to be always in sight and one tap away, and to cost almost no room. It is a choice of
   one of two, with the current one shown: a segmented toggle, shadcn's **ToggleGroup**, not two
   buttons or Tabs (nothing below it is a tab panel of the page), and not a single button that
   only says where it goes (the Owner couldn't see which view this is at a glance).
5. **Where does it float?** **(call)** At the top right of the Session, just under the TopBar,
   over the content, in both views and on every Device. The bottom is where the newest matters:
   the Chat view's Compose field and Go to latest, and the TUI's input box, whose right end a pill
   would hide as a long Prompt wraps. The top shows the oldest lines of either view, the cheapest
   place to cover. It sits beside the TopBar's own controls, where the Owner already reaches for
   the meters and More. It never moves when the view switches.
6. **What about thumb reach on a phone?** The top right is a reach, the trade made for the
   content: the choice is remembered per Device, so it is a rare tap; V on a keyboard switches
   too (ticket 186). The Waiting notice's own button still takes the Owner to the TUI.
7. **And the on-screen keyboard?** With the keyboard up in the TUI view the TopBar goes, and so
   does the switch, as the band did: the Owner is typing. In the Chat view the keyboard is under
   the Compose field, far from the switch.
8. **What about notices at the top?** A Session's notice, and Waiting over the Chat view, lie at
   the top. The switch goes under the notice while one shows, gliding down and back up, so it
   never covers a notice's words or its Dismiss.
9. **How does it look and move?** A small pill on the raised shade with the overlay shadow, so it
   reads as floating over either view, light or dark: each segment an icon and its word,
   MessagesSquare for Chat and SquareTerminal for TUI, at the target size on a touch screen. The
   chosen segment's fill glides to the other on a switch, at the design language's open timing;
   under reduced motion nothing slides (ADR 0029), so the fill cross-fades to the other at the
   close timing. It goes with the keyboard up, as the TopBar does.
10. **What happens to the band's room?** It goes: the terminal and the Chat view take the whole
    height down to the Compose field or the key row. That changes the terminal's size once, as
    any resize does; a switch itself still never resizes the Session (ticket 262).
11. **The Callout when a Compose draft can't go into the TUI on a switch?** It stays, pointing
    at the switch from below.
12. **Docs and pictures?** In the same work: the guide's pictures and words for the views, the
    README's walkthroughs, the docs screenshots, the Design page's specimen and the demo page.

# Grill: a Session shows whether Claude Code is working or has handed the turn back (ticket 354)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, Storyboards 2, 3, 4 and 5, GLOSSARY.md, the design
language (1.6, 3.2, 3.12), ux-principles 18, ADRs 0006, 0020 and 0053, Claude Code's hooks
reference, and the code on `main` (`src/server/claude-launch.ts`, `src/server/tmux.ts`,
`src/server/terminal.ts`, `web/src/components/LiveDot.tsx`, `TopBar.tsx`, `SessionRow.tsx`,
`IdeaSheet.tsx`). The calls the agent made are marked **(call)**.

## The ticket's question

> the word for the two states (GLOSSARY.md; "Waiting" and "Finished" are taken), and whether
> §3.12's rule that Live moves "where it means Running" becomes "where Claude Code is working".

## Questions and answers

1. **What are the two words?** **Working** and **Your turn**, the words Storyboards 2 and 4
   already put in the TopBar's subtitle and on the sheet's Session row. Neither collides:
   Waiting is a stop partway through a turn, Finished is about the Idea, and Done about an Idea.
2. **Is Waiting Working or Your turn?** **(call)** Your turn. Waiting is the Owner's turn in the
   plainest sense, and Live already rests while a Session waits (principle 18). So Working is
   exactly when Live moves: running, not Finished, needing nothing, and on a turn. The Waiting
   icon and its words still say the more urgent thing.
3. **And a Session just opened, its Prompt typed in and not sent?** Your turn: the Prompt is the
   Owner's to send (ADR 0006), and nothing is at work.
4. **Does §3.12's rule change?** Yes: Live may move only where it means Working. Live's colour
   still marks a running Session, so its dot stays, still, on Your turn. A rule changes, so it
   gets ADR 0059.
5. **How does k-factory know a turn's edges?** From the hooks it already passes. `UserPromptSubmit`
   marks the pane Working; `Stop` and `StopFailure` end it, and so does `SessionStart` except on
   compaction, which keeps the turn, as Waiting's hooks do (ADR 0020). A subagent's events never
   change it.
6. **What ends a turn that the Owner interrupts?** Claude Code fires no `Stop` on an interrupt;
   its `Interrupt` hook needs v2.1.335, and the pin is 2.1.332 (ADR 0053). **(call)** The Owner's
   own Escape or Ctrl+C, sent alone from a k-factory terminal, ends it, as the Owner's key ends
   Waiting. Moving the pin is its own change; once it moves, the `Interrupt` hook covers
   interrupts typed outside k-factory too.
7. **What about a Session launched before this change?** **(call)** Its pane carries no mark, and
   no mark reads as Working, so it looks as it did, rather than every running Session going still
   at once after an update.
8. **Where are the words?** The Session page's TopBar subtitle ("Grill stage · alpha · Your
   turn") and the sheet's Session row, beside its state badge. The chip says it only by its
   ripple, and "Working" in its description, so words still carry what the picture shows (3.12).
9. **No layout shift as the words change?** **(call)** On the Session row both words take the
   same room, the wider one's, whichever shows; in the subtitle the words sit at the end of a
   one-line text that is cut short, so nothing around them moves.
10. **Which Button is the sheet's default?** Storyboards 2, 3 and 5: the Session row's open
    action, Open Session (or Answer while Waiting), while Claude Code works or waits; the first
    Route once the turn is the Owner's. **(call)** While the Session row leads, the manual open's
    Button (`Start Session` / `Type into Session`) is outline too, so the sheet keeps one default;
    folding that section away stays #257's.
11. **Reduced motion?** Unchanged: the ripple and the light don't run, and the resting frame is
    the same in both states (1.6).

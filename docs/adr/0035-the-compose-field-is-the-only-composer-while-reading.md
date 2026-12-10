# 35. The Compose field is the only composer while reading, and its draft goes to the terminal unsent

A Session has two places the Owner can write: the Compose field under the Reading view, and Claude Code's own input in the Terminal view (#140, #144). Both feed the one Claude Code in the Session's tmux pane (ADR 0025), so a message started in one can be finished, or doubled, in the other. This decides how the two drafts meet.

## Decision

- While the Reading view shows, the Compose field is the only place to write: the terminal under it takes no keys.
- Send pastes the message into the pane as the Stage's Prompt is pasted (ADR 0006), line breaks kept as line feeds, then presses Enter as a key of its own. It waits for any Prompt still owed to the Session, so they arrive in order. Sending into an Exited or Stopped Session is refused.
- Switching to the Terminal view with text in the field pastes it into Claude Code's input, unsent, and clears the field once it is in. If that fails, the draft stays in the field and a Callout at the view switch says why.
- Every Claude Code dialog is answered in the terminal: a permission prompt, `AskUserQuestion`, plan approval (`ExitPlanMode`) and an MCP elicitation alike. The Compose field doesn't answer dialogs. The Owner accepted the trip to the terminal as the price of safety: dialogs may send him back to the terminal, which he accepts because it prevents accidents. Questions Claude asks in plain text at the end of a turn, as a Grill does, are no dialog: the Session isn't Waiting (ADR 0020), so the Compose field answers them, a multi-line answer included.
- While the Session is Waiting, Claude Code shows a dialog rather than its input, so a switch leaves the draft in the field: pasted into the dialog, it could answer it (ticket 145). For the same reason Send is off while Waiting, the draft stays, and a line over the field's top says to answer in the terminal first; the server refuses a message or a draft carry while Waiting too, so a stale page can't send one.
- k-factory doesn't read the screen (ADR 0020), so a line left half-typed in the terminal joins the next message sent. The page follows what the Owner typed into the terminal since its last Enter or Ctrl+C, a carried draft included, and the Compose field says so in a line laid over the conversation's foot, just above the field, so nothing shifts as it comes and goes.
- The draft is kept on the Device, per Session, until it is sent or carried (design language 3.5).

## Considered Options

- **Reading the TUI's input line off the screen**, to show it in the Compose field. Rejected by ADR 0020: the screen is Claude Code's drawing, not data.
- **Clearing the terminal's input (Ctrl+U) before each Send.** It would throw away what the Owner typed there, against ux principle 8.
- **Answering `AskUserQuestion` or plan approval from the web through a hook** (research in docs/research/dual-mode.md). A hook that waits on the web would hold the terminal's dialog back meanwhile, and an answer typed in the wrong place could approve something unseen. The Owner chose the terminal for every dialog to prevent accidents.
- **Carrying the draft with xterm.js's own paste.** xterm.js turns line breaks into carriage returns, which can send early; the server's tmux paste keeps them as line feeds.

## Consequences

- A half-typed terminal line can join a message; the note under the field is the only warning, and it can also show after keys that typed nothing Claude Code kept.
- A pasted `/command` may or may not run as a slash command; the Terminal view is there for it.

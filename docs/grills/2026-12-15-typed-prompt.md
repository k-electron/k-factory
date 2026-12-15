# Grill: a Prompt typed and unsent, seen from the Reading view (#668)

15 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: the bug
came from the outside review of the Storyboards (#280), so these answers settle only how it is
fixed. Every answer is the agent's, taken from #668, ADR 0006 (a Prompt is typed, never sent),
`src/server/tmux.ts` (how a Prompt is pasted, and the hooks' nudge count), `src/server/sessions.ts`
and the Reading view's code on `main`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **How does k-factory know a Prompt still waits in Claude Code's input?** Claude Code's
   `UserPromptSubmit` hook adds one to the pane's nudge count each time a message is sent
   (`@kf-nudges`, ticket 143). **(call)** When k-factory types a Prompt in unsent (a Stage's
   Prompt, or Carry on's words), it notes the pane's nudge count beside it, in a pane option of
   its own. The Prompt waits while the count is unchanged. A Compose draft carried to the Terminal
   view is the Owner's own text and isn't marked: "What you typed in the Terminal view will join
   this message" already says so; carried while a Prompt waits, it goes under the Prompt. A
   pane option lives with the Session in tmux, so it outlives a restart of k-factory, as the other
   `@kf-` options do.
2. **What if the Owner clears the input in the Terminal view?** k-factory can't see that; it
   still says a Prompt waits until the next message is sent. **(call)** Rare, and the cost is one
   blank line before the Owner's words; nothing is lost.
3. **What does Send do while a Prompt waits?** It sends the Owner's words under the Prompt, after
   a blank line, so they read as two paragraphs of one message, never glued on.
4. **What does the Reading view show?** A line above Compose, while the Prompt waits: "A Prompt is
   typed in Claude Code's input, unsent. Send adds your words under it." The Terminal view shows
   the Prompt itself; the line says where it is, not what it says. **(call)** Not the Prompt's text
   in the conversation: it isn't Claude Code's yet, and the Terminal view is where it is edited.
5. **Where does the Session say so?** A new field on a Session, `promptTyped`, true while a Prompt
   waits, read with the pane's other options on each poll.

## Docs

- The user guide (Answer, the Reading view) and Storyboard 11's Redirect it say it.

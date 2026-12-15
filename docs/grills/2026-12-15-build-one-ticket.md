# Grill: one Ticket built on its own, in a fresh Session (#659)

15 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: decision
#653 settled the shape, so these answers settle only how it is built. Every answer is the
agent's, taken from #653 and #659, ADR 0006 (a Prompt is typed, never sent), ADR 0061 (each Idea
works in its own worktree), `src/shared/pipeline.ts`, `src/server/sessions.ts` and the Idea
sheet's code on `main`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **Which Stage is "its Build Stage"?** Stages are free, and the Flows name theirs: Grill and
   Wayfinder run Tickets into `Build` (`/implement-spec {{issue}}`); Small and Triage have
   `Implement` instead, and Diagnose has neither (`pipeline.ts`, `DEFAULT_FLOWS`). **(call)** The Stage named
   Build in the Idea's Flow, or on the Pipeline when it has no Flow. With none, a Ticket row
   offers no Build: there is no Stage whose Launch options to take.
2. **What is typed?** `/implement #<ticket>`, ask-matt's "`/implement` per ticket", in the form
   `{{issue}}` already fills (`#41`), unsent (ADR 0006).
3. **Fresh or continued?** Fresh, whatever Build's own policy: ask-matt `/clear`s context
   between tickets, and #653 asks for a fresh Session.
4. **Does the Idea move, or its conversation change?** No. **(call)** The Session is not
   recorded as a Move's open, so the next Move that carries on picks the Idea's own last
   conversation, not a Ticket's.
5. **Where does it run?** In the Idea's worktree (ADR 0061), as every Session of the Idea.
6. **How does the Session's row name the Ticket?** **(call)** The Session keeps the Ticket's
   number (a new `ticket` column on `sessions`), and its row reads "Session at Build for Ticket
   #12 · sonnet".
7. **Which rows offer it?** An open Ticket with no open blocker, on an Idea that isn't Done,
   whose Workspace's folder is there. **(call)** The server refuses any other: a Ticket the Idea
   doesn't have, a closed or blocked one.
8. **Where is the button, and what does it look like?** On the Ticket's row, before its number
   (design language: an action sits beside its thing), a small outline Button "Build", 44 px on
   touch. Pressing it opens the Session's page with the Prompt typed, as Start Session does.
9. **What if Build is pressed twice?** Two fresh Sessions, as two presses of Open a Session at
   a Stage make; nothing here needs more.

## Docs

- Storyboard 8, the user guide (Steer) and the Glossary (**Ticket**) say it.

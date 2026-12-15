# Grill: a Session the plan's limit stopped carries on by itself (#656)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #656, decision #651, ADR 0006 (a Move opens its Session with the
Prompt unsent), ADR 0035 (the Compose field), ADR 0059 (live means Working), tickets 166 and 168
(the plan's usage) and the code on `main`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **How does k-factory know a Session stopped on the limit?** A `StopFailure` hook matched on
   `rate_limit` sets `@kf-limited-at` on the Session's pane to the second it stopped
   (`claude-launch.ts`, ticket 166). The pane keeps it; nothing clears it. The poll reads it into
   `HeldSession.limitedAt`, and the store keeps the newest stop as `limited_at`, with
   `limited_until` the reset of the fullest window in the reading kept then, or null with no window
   to go by (`recordRateLimitStop`).
2. **How does it know the limit has reset?** `limited_until` is known and has passed, and no
   window in the plan as it stands now (`planAt`, which drops a window whose reset has passed) is
   at 100%. A newer reading that still shows a full window keeps the Session waiting. A stop with
   no known reset is left alone, as #651 decided.
3. **How does it know nothing was sent since the stop?** It can't from the pane today: the turn
   mark (`@kf-working`, ADR 0059) is `0` after any ended turn, and the stop's second stays on the
   pane after the Owner sends more. **(call)** The `StopFailure` hook that notes the stop also
   notes the pane's nudge count then, `@kf-limited-nudges`. Every message sent nudges
   (`UserPromptSubmit`, ticket 143), so while the count is still that, nothing was sent since.
   A first try marked the second of the last message sent instead; the test that sends a message
   just after the stop showed a second can't tell them apart, and a count can.
4. **What about a pane launched before that hook?** It has no `@kf-limited-nudges`, so k-factory
   can't tell whether the Owner sent something after the stop. **(call)** It is left alone, the
   safe side. Every pane launched from now on has it.
5. **Which Sessions?** Running ones whose Claude Code's turn is the Owner's, not Waiting, whose
   last turn ended on the limit. A Closed, Exited or Stopped Session is not in tmux as running, so
   the check never sees it. Workspace Sessions too, such as Skills setup: the limit is the
   account's, and they are Sessions like any other.
6. **Once per stop: how?** **(call)** The Session's row keeps the stop it answered,
   `limit_answered`, and when, `limit_carried_on_at`. A stop is answered only when it is newer
   than the one kept, noted before the send, so a poll that comes during the send never sends
   it twice. Both stay across a restart.
7. **Sent how?** As Compose's Send does (ADR 0035, ticket 144): after any Prompt still owed to the
   Session, pasted and Enter pressed. It goes only while the Session runs and isn't Waiting, the
   same checks Send makes.
8. **Doesn't that break ADR 0006?** No, as #651 says: ADR 0006 is about a Stage's Prompt, new work
   the Owner hasn't approved. This resumes work the Owner already sent. A new ADR records it
   beside ADR 0006.
9. **What does it say?** "The plan's limit has reset. Carry on where you stopped.", the words #656
   gives. In the Glossary it is **Carry on after limit**, kept apart from **Carry on**, which opens
   a new Session where a stopped one left off.
10. **What if the Owner typed into the input and didn't send?** k-factory can't see unsent text
    in Claude Code's input. **(call)** The message is pasted after it, as Send's would be, and
    goes with it. The user guide says so, and the Switch turns it off. Reading the screen to guess
    is the kind of screen-scraping ADR 0059 moved away from.
11. **Where is the Switch?** In Settings' k-factory tab, in Plan usage, where the limit is
    already shown: "Carry on after the plan's limit", on by default. It is the Host's first
    setting of its own, kept in a one-row `host_settings` table, and on `AppState.settings`.
    `PUT /api/settings` changes it. Off, nothing is sent; a Session it found stopped stays stopped
    until the Owner looks.
12. **How does the Owner see it happened?** The Session's row in the Idea sheet, and its newest
    row in History, say "Carried on after the plan's limit" with the time, a quiet line like the
    Session's other notes (UX principle 3, Storyboard 2's row). `Session.carriedOnAfterLimitAt`
    carries it.
13. **When does it check?** Each time the poll reads the Sessions, every 3 seconds, so a reset is
    answered within a few seconds and needs no timer of its own.

## Found in review

- A Move onto a Continue Stage types its Prompt into the running Session, unsent (ADR 0006). A
  Session a Move carried on after its stop would have had that Prompt sent with the message. It
  is left alone now: a Move is the Owner taking the Session back.

## Not changed

- Carry on, Continue and Fresh. A Stage's Prompt is still never sent (ADR 0006).
- Sessions that stopped for any other reason.

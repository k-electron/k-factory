# Grill: a Move onto a Continue Stage compacts the conversation first (#658)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #658, decision #652, ADR 0006 (a Move opens its Session with the
Prompt unsent), ADR 0035 (Prompts owed to a Session arrive in order), ADR 0059 (live means
Working), Claude Code's hooks reference and the code on `main`. The calls the agent made are
marked **(call)**.

## Questions and answers

1. **Where does the Owner see it?** On the quiet line under a Route Button that carries on the
   running Session, "Continues the running Session" with its context fill (ticket 167,
   `continuedSession`). That line is the only place the fill and the Move meet. **(call)** The
   "Compact first" Checkbox joins that line, checked, only when the fill is at or past the
   attention line (`CONTEXT_LINES.attention`, 15%).
2. **What about Move to and a drag onto a Stop?** Neither shows the fill. **(call)** Move to's
   note for such a Stage says "Compacts, then continues the running Session" and the Move
   compacts, as the Checkbox's default would; a drop does the same. Unchecking is on the Route
   Button's line; everywhere else takes the default, which is what #652 decided.
3. **What does the Move send?** `/compact Keep what the <Stage> Stage needs: the decisions
   made, the open questions and the Issue.`, sent with Enter, as Compose's Send sends. The
   Stage's Prompt follows, typed and never sent (ADR 0006). `/compact` takes instructions for
   what to keep (Claude Code's slash commands).
4. **How does k-factory know compaction has finished?** Claude Code fires `SessionStart` with
   `source: "compact"` after auto or manual compaction (hooks reference, SessionStart matchers).
   k-factory already reads that source, to keep the turn through it (`ON_COMPACTION`).
   **(call)** A new `SessionStart` hook adds one to the pane's `@kf-compactions` when its stdin
   is a compaction, with tmux's own arithmetic, as the nudge count does. The Move notes the count
   before it sends, and types the Prompt once the count has moved.
5. **What if compaction never reports?** `/compact` can fail and print an error with no hook.
   **(call)** After five minutes the Prompt is typed anyway: it is unsent, so the Owner loses
   nothing but the wait, and a Prompt never typed would be worse.
6. **What if Claude Code is working, or Waiting, when the Move lands?** A message sent then would
   be queued or, while Waiting, answer the dialog unseen (spec 140 stories 25 and 26). **(call)**
   The `/compact` waits until the turn is the Owner's and nothing is Waiting, then goes.
7. **How does it survive a restart?** Owed Prompts are stored (#151). **(call)** The compaction
   is an owed item too, with the count it was sent at, so a restart before it finished waits for
   that count to move rather than sending again.
8. **The resumed case?** A continuing Move into a stopped conversation starts a new Session with
   `--resume` (ADR 0026); its owed items wait for it to report a conversation, so the
   compaction goes first once it is ready, as the ticket asks.
9. **Can the Owner see the fill of a stopped Session?** No: the fill comes from the pane's
   status line, and a stopped Session has no pane. **(call)** The Checkbox shows only where a
   fill shows. A Move that asked to compact and finds the Session stopped carries on in a new
   Session and compacts once it is ready. A Move onto a Fresh Stage ignores the ask.
10. **Which line, and why not the danger line?** The attention line, the Owner's own and the
    smart zone's edge (#652).
11. **Is `/compact` "sending a Prompt", against ADR 0006?** No: it is housekeeping the Owner
    ticked, and the Stage's own Prompt is still never sent (#652, call 4). An ADR records it.

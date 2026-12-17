# Grill: Sessions that carry on by themselves after they stop

17 Dec 2026. A grill with `/grill-with-docs` by an agent standing in for the Owner: no answer
needs the Owner's judgement. The ask, summarized: to talk him through auto recovery first, and then to run an AI-DLC cycle on it with the builder. Before it: that k-factory's stored state has to record Claude session ids, so that every piece of work can be resumed if tmux or Claude dies. ADR 0026 says
nothing relaunches by itself; ADR 0062 already sends a message after the plan's limit resets. The
calls the agent made are marked **(call)**.

## Questions and answers

1. **What can stop a Session without the Owner?** Claude Code crashing or being killed (an exit
   code that isn't 0, or a signal), tmux going away, and the Host restarting, as after a power
   cut or an OS update. A k-factory update restarts only the server: tmux and its Sessions keep
   running (ADR 0001, 0067), so nothing needs carrying on.
2. **Which Sessions carry on by themselves?** **(call)** One k-factory saw running and then saw
   stopped, Exited or Stopped, that nobody closed, whose exit wasn't a clean one (code 0, as
   after `/exit`). A Session that stopped before this shipped, or while k-factory wasn't
   watching it, is left alone: the Owner may have walked away from it long ago. To know across a
   Host restart, the Session's row keeps "seen running", written only when it changes.
3. **What does it do?** **(call)** Carry on, as the Owner's button does: a new Session at the
   same Stage, Launch options and folder resumes the conversation, and the old one is Closed.
   One path, so the History, Recover and the claim on the old Session stay as they are.
4. **Does it send anything?** **(call)** Only when Claude Code was working on a turn when the
   Session stopped: then k-factory sends the Carry on Prompt, "Carry on where you stopped. Check
   the working tree first.", as Compose's Send does, once the new Session has reported its
   conversation. Work the Owner already sent goes on, as in ADR 0062. When the turn was the
   Owner's, or Claude Code was Waiting on a question, the Prompt is typed and not sent, as the
   Owner's Carry on does: the Owner had the next word. The Session's row keeps the turn last
   seen, written when it changes.
5. **What if the resume finds no conversation?** Nothing is sent: a new, empty conversation
   would take "carry on" as a fresh ask. The Prompt stays typed, and the row says the
   conversation couldn't be found, as today (#150). No more tries follow.
6. **What if it keeps crashing?** **(call)** At most three tries in a row, the first 5 seconds
   after the stop is seen, the second after a minute, the third after five. A try counts toward
   the three only if the Session before it ran under ten minutes; one that ran longer starts the
   count again. After the third, the stopped Session says it stopped again after three tries, and
   its Carry on button is the way on. The 5 seconds let a passing failure to read tmux pass: a
   Session seen running again is left alone.
7. **What about the worktree another Session uses?** **(call)** If the Owner or a Move has
   opened a Session for the same Idea or Workspace after the stopped one, and it is running, the
   stopped one is left alone: two Claudes in one worktree would fight. Sessions carried on by
   themselves, and a Ticket's Session, which is opened beside the Idea's own, don't count, so
   after a Host restart every Session the Idea had comes back.
8. **What about a Prompt still owed to the Session?** **(call)** A Session that stopped before
   it reported a conversation was still starting, and has nothing to resume, so it is left alone
   and its Carry on button is the way on. A Prompt still owed to it is dropped as ADR 0026 says.
   The exception is a Session that itself carried on by itself: its conversation is the one
   before it, so it carries on again, within the three tries.
9. **What about a finished Idea, a removed Stage or a missing folder?** Left alone: Carry on
   would refuse them, so k-factory doesn't try.
10. **How does the Owner know?** The new Session's row and its History row say "Carried on by
    itself after the Session stopped", with the time (UX principle 3). The gave-up Session says
    so in its ending.
11. **Can the Owner turn it off?** **(call)** Yes: a Switch, "Carry on after a Session stops",
    in Settings' k-factory tab, on by default like ADR 0062's. Off, nothing carries on by itself.
12. **Where does it run?** **(call)** At each read of the Sessions, every 3 seconds, after the
    limit check. The start is quick; the wait for the conversation and the send run on their
    own, so the read isn't held up. Closing the old Session first is the claim, so a second read
    never starts it twice.
13. **Is this monumental?** No. It reverses one line of ADR 0026 behind a Switch the Owner can
    turn off, and it follows ADR 0062, which the Owner asked for.

## Left out

- Relaunching sessions in their old tmux names, or keeping Claude Code alive another way: tmux
  and Carry on already give a new Session with the same conversation.
- Telling a passing tmux failure apart inside `held()`: the 5-second wait and the check that
  Carry on makes again cover it.

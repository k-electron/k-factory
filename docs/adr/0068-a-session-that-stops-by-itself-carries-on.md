# 68. A Session that stops by itself carries on by itself

ADR 0026 made Carry on a button and said nothing relaunches by itself: a Session that Claude
Code's crash, tmux or a Host restart stopped waits for the Owner. Work the Owner sent at night
then waits until morning, as it did on the plan's limit before ADR 0062. The Owner asked that "if
tmux dies or Claude dies, all work can be resumed". The grill is
[2026-12-17-auto-recovery](../grills/2026-12-17-auto-recovery.md).

## Considered Options

- **Keep Carry on a button.** Dropped: a Build that crashes at night waits all night.
- **Relaunch every stopped Session at Host boot.** ADR 0026 dropped it: it relaunched Sessions
  the Owner had long left and sent nothing. Dropped again.
- **Carry on a Session k-factory saw running and then saw stop by itself, behind a Switch.**
  Chosen.

## Decision

- A Session **carries on by itself** when k-factory saw it running and then saw it stopped
  (Exited or Stopped), nobody closed it, and it didn't exit with code 0. It is Carry on, as the
  Owner's button does it (ADR 0026): a new Session resumes the conversation, and the old one is
  Closed. This replaces ADR 0026's "nothing relaunches by itself".
- The Session's row keeps whether it was last seen running and its turn then, written only when
  they change, so a Host restart is caught too.
- When Claude Code was working on a turn, the Carry on Prompt is sent, as Compose's Send does,
  once the new Session has reported its conversation. When the turn was the Owner's, or Claude
  Code was Waiting, it is typed and not sent. When the resume found no conversation, nothing is
  sent.
- A Session that never reported a conversation was still starting: it is left alone, and a
  Prompt still owed to it is dropped, as ADR 0026 says. One that itself carried on by itself
  carries on again.
- At most three tries in a row: 5 seconds, a minute and five minutes after the stop is seen. A
  try counts only if the Session before it ran under ten minutes. After the third the stopped
  Session says "It kept stopping soon after starting, so it wasn't carried on again.", and its
  Carry on button is the way on.
- Left alone: a Session whose Idea or Workspace has a running Session opened after it, other
  than one that carried on by itself or one that builds a Ticket; a finished Idea. A removed
  Stage or a missing folder makes Carry on refuse, and the Session is left as it is.
- The Switch "Carry on after a Session stops", in Settings' k-factory tab, is on by default, in
  `host_settings`.
- The new Session's row and its History row say "Carried on by itself after the Session
  stopped", with the time.

## Consequences

- A Host restart brings back every Session that was running, each resuming its conversation.
- A turn cut mid-edit is resumed with "Check the working tree first", as the Owner's Carry on is.
- A Session that crashes on start stops after three tries rather than looping.
- If the Owner quits Claude Code another way than `/exit` and its code isn't 0, it carries on;
  the Owner closes the Session instead.
- Nothing leaves the Host or the tailnet.

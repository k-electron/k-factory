# Retro: Sessions carry on by themselves (#805, #806, #807)

Feature work, grill route ([grill](../grills/2026-12-17-auto-recovery.md),
[ADR 0068](../adr/0068-a-session-that-stops-by-itself-carries-on.md)).

## What happened

A Session k-factory saw running that Exited or Stopped without the Owner, as when Claude Code
crashed or the Host restarted, now carries on by itself in its conversation. The Carry on
Prompt is sent when Claude Code was working on a turn and typed when the turn was the Owner's.
A Session that keeps stopping soon after it starts gets three tries (5 s, 1 min, 5 min), then
says so. A Switch in Settings' k-factory tab, on by default, turns it off. The Session's row,
its History row and its page say what happened. ADR 0026's "nothing relaunches by itself" no
longer holds.

## What went well

- It reuses Carry on whole, so History, Recover and the claim on the old Session needed nothing
  new.
- The real tmux harness with the fake Claude Code covers a kill at work, a kill at the Owner's
  turn, a Host restart, a crash loop and a sibling Session the Owner opened.

## What went wrong

- The first at-work tests were flaky. The cause was the tests reading the screen before the
  server had noted the turn, not the feature; they now wait on what the server noted.
- Review found that a carried-on Session killed before the next read wasn't noted as running,
  so a Session that crashes as it starts stopped after one try with nothing said. A test now
  covers it, red before the fix.
- Review also found that a failure while sending the Prompt could take the server down. It is
  now caught.

## What to keep in mind

- If the server restarts in the few seconds before a carried-on Session reports its
  conversation, its Carry on Prompt is lost and the Session waits for the Owner. Rare; not
  worth a stored Prompt now.
- If Carry on itself fails, the stopped Session is left with its own Carry on button, with no
  further tries.

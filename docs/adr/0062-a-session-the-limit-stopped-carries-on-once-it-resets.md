# 62. A Session the plan's limit stopped carries on once the limit resets

A Session stopped by the plan's rate limit says Limited, with when the limit resets, and then
waits for the Owner (ticket 166). Work the Owner sent at night waits until morning, though the
Owner asked for work that carries on by itself after a limit (#651, #656). ADR 0006 has k-factory
type a Stage's Prompt and never send it, so the Owner can edit it first.

## Considered Options

- **Leave it to the Owner.** Dropped: a Build that hits the limit at night waits all night.
- **Type the words, unsent, as a Prompt is.** Dropped: nobody is there to press Enter, so the
  Session still waits.
- **Send the words once the limit resets, behind a Switch.** Chosen.

## Decision (#651, #656)

- Once the plan's limit has reset, k-factory sends each Session the limit stopped "The plan's
  limit has reset. Carry on where you stopped.", the **Carry on after limit** message. This is
  not ADR 0006's case: that is about a Stage's Prompt, new work the Owner hasn't approved, and
  this resumes work the Owner already sent. A Stage's Prompt is still never sent.
- The limit has reset when its known reset time has passed and no window in the newest reading
  that still stands is full. A stop with no known reset is left alone.
- Only a running Session whose turn is the Owner's, not Waiting, and whose last turn ended on the
  limit, is sent it. The `StopFailure` hook that notes the stop's second also notes the pane's
  nudge count then; a message sent after the stop nudges, so while the count is still that,
  nothing was sent since. A pane launched before this has no count and is left alone. Nor is
  one a Move carried on since the stop, typing its Stage's Prompt in: the message would send it.
- Each stop is answered once: the Session's row keeps the stop it answered and when, noted
  before the send, so a poll during the send never sends it twice.
- It goes as Compose's Send does (ADR 0035): after any Prompt still owed, pasted, Enter pressed.
- k-factory checks at each read of the Sessions, every 3 seconds.
- The Switch "Carry on after the plan's limit", in Settings' k-factory tab under Plan usage, is
  on by default, as the Owner asked; off, nothing is sent. It is the Host's first setting of its
  own, in a one-row `host_settings` table.
- The Session's row and its newest History row say "Carried on after the plan's limit" with the
  time (UX principle 3).

## Consequences

- Unsent text the Owner left in Claude Code's input goes with the message, as with Send:
  k-factory can't see it. The user guide says so, and the Switch turns it off.
- Workspace Sessions, such as Skills setup, carry on too: the limit is the account's.
- Sending stays on the Host: nothing leaves the tailnet.

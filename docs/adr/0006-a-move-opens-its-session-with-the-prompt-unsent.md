# 6. A Move opens its Session, with the Prompt typed in and unsent

A Move to a Fresh Stage opens a new Session and a Move to a Continue Stage carries on the Idea's conversation; either way, and whenever the owner opens a Session by hand, the Stage's Prompt is pasted into Claude Code once it reports it is ready, and never sent. The owner asked for Sessions opened "due to a state transition that warranted a fresh session", with a Prompt he can "fire off, or edit if i want before firing off".

## Considered Options

- **A Move fires nothing; the owner fires the Prompt from a form** (first slice). Dropped: no Session opened on a transition, and the form duplicated the editing the terminal already offers.
- **Pass the Prompt as Claude Code's first argument, or paste it and press Enter.** Dropped: Claude Code sends it at once, so the owner can't edit it first.

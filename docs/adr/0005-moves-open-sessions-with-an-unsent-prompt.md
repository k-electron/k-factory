# 5. Each Idea has one Issue, and a Move opens its Session with the Prompt unsent

The owner wants the terminal to be "all setup ... and automatically has the right issue preloaded and state specific prompting that i can then fire off, or edit if i want before firing off", and future Sessions to open "manually or due to a state transition that warranted a fresh session". So:

- When an Idea moves onto the Pipeline, k-factory opens a GitHub Issue for it in the Workspace's repo. That one Issue serves every Stage. `/to-spec` writes the spec into it, and `/to-tickets` hangs the tickets off it as sub-issues. With no GitHub repo, or no `gh`, the Idea has no Issue and says why.
- A Move to a Fresh Stage opens a new Session. A Move to a Continue Stage carries on the Idea's last conversation, in its running Session or resumed in a new one. A running Session is never stopped by a Move.
- Whoever opens it, a Session gets its Prompt typed into Claude Code's input once Claude Code reports that it is ready, and the Prompt is never sent. The owner sends or edits it in the terminal. Launch options come from the Stage and the Workspace's Overrides, never from the open itself.

## Considered Options

- **A Move fires nothing; the owner fires a Prompt from a form** (ADR-0004, first slice). Dropped: no Session opened on a transition, and the form duplicated the editing the terminal already offers.
- **Track the Issue that `/to-spec` creates**, by scanning the repo or the transcript. Dropped as guesswork: an Issue opened at the start is known for certain.
- **Pass the Prompt as Claude Code's first argument.** Dropped: Claude Code sends it at once, so the owner can't edit it first.

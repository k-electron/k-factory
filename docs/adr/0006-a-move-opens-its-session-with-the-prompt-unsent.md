# 6. A Move opens its Session, with the Prompt typed in and unsent

Amended by ticket 744: the launcher no longer unsets the `K_FACTORY_*` settings. The Host starts its tmux server without them, so no pane ever had them to unset.

A Move to a Fresh Stage opens a new Session and a Move to a Continue Stage carries on the Idea's conversation; either way, and whenever the owner opens a Session by hand, the Stage's Prompt is pasted into Claude Code once it reports it is ready, and never sent. The owner asked for Sessions opened "due to a state transition that warranted a fresh session", with a Prompt he can "fire off, or edit if i want before firing off".

## Considered Options

- **A Move fires nothing; the owner fires the Prompt from a form** (first slice). Dropped: no Session opened on a transition, and the form duplicated the editing the terminal already offers.
- **Pass the Prompt as Claude Code's first argument, or paste it and press Enter.** Dropped: Claude Code sends it at once, so the owner can't edit it first.

## How (#19)

- Every launch passes `--settings` with a silent `SessionStart` hook, as k-bench passes its own. Since #156 the same settings also start Claude Code's focus view (ADR 0027). Claude Code runs it once a conversation starts, on launch or resume. It signals a tmux `wait-for` channel named for the Session; the server waits on that channel. tmux remembers a signal sent before anyone waits, and closing a Session releases its waiter.
- The Prompt is typed with one `paste-buffer -p -r`: a bracketed paste when Claude Code asked for one, and line breaks kept as line feeds, which Claude Code takes as new lines in its input. A carriage return would press Enter, so nothing is sent even without bracketed paste. Nothing presses Enter after it.
- Continue on a running Session types the Prompt in as soon as that Claude Code is ready, after any Prompt still waiting for it, so Prompts arrive whole and in order. Unsent Prompts add up in the input.
- A Claude Code that ends before it reports ready releases the wait, so nothing is left waiting.
- The open request carries only the Session policy. A Prompt typed in while k-factory restarts is lost; the Session stays open and idle. Since #151 such a Prompt is stored and the next Instance types it once the Session reports a conversation (ADR 0026).
- Checked against a stand-in for Claude Code that reads keys as Claude Code does. Two things only the Host can show: that Claude Code's input is up, with bracketed paste on, when `SessionStart` runs, and that no first-run dialog is in front of it then.

## How (#20)

- `POST /api/ideas/:id/moves` is the one Move operation. It moves the Idea, records the Move, then opens or carries on a Session through the same code as `POST /api/ideas/:id/sessions`, with the target Stage's Session policy, and answers `{ idea, sessionId }`. The web lands in that Session's terminal.
- A Move to the Idea queue, or to the Stage the Idea is in, opens nothing. A Move whose Workspace's folder is missing still moves the Idea and answers a null `sessionId`.
- A Move never stops a Session, so an Idea moved along Fresh Stages can have several running at once; the Owner stops them from the History.
- Every open, by a Move or by hand, is a row in `session_opens` with its Session, Stage and whether it carried on a running Session. Sessions opened before #20 are backfilled as one open each. The History is the Moves and the Session opens, in time order.

## How (#527)

- The launcher's environment is Claude Code's; the project's commands get it less the Host's own. The launcher unsets every `K_FACTORY_*` setting before Claude Code starts, and a third silent `SessionStart` hook appends `unset TMUX TMUX_PANE KF_READY_CHANNEL` to `CLAUDE_ENV_FILE`, which Claude Code runs before each Bash command. Claude Code and the ready and conversation hooks keep all three. Since #618 the same hook also writes the pane's PATH less every folder of the checkout the server runs from, as `export PATH='…'`, so a command finds the Owner's Node and pnpm, not the Host's own.

# 26. Sessions are not switched in place, and a stopped one carries on its last conversation

The Owner said Sessions may be reused across Stages, with `/clear` and model switches, as long as k-factory holds up when Claude Code or tmux dies, and has a way back when everything is broken (#147). Two questions get decided here: whether a Fresh Stage reuses the running Claude Code, and how work carries on after a failure.

## Decision

- A Fresh Stage still starts a new Claude Code in a new Session, launched with its Launch options as flags. A Continue Stage still types into the running Session. So reuse happens only where the conversation is the same one.
- A Session's conversation is the one its SessionStart hook last reported. That changes on `/clear` and `/resume`. k-factory stores it, because tmux's pane options die with tmux. Continue, Carry on and Recover all resume that conversation.
- A Session that stops says why: Exited, with Claude Code's exit code, or Stopped, because tmux or the Host went away. One tap, _Carry on_, resumes its conversation in a new Session at the same Stage, with the same Launch options and folder, and types an unsent Prompt to check the working tree. Nothing relaunches by itself.
- A resume that comes up as a new conversation, because the transcript is gone, is shown and recorded, never silent.
- _Recover_ on an Idea lists every conversation it had and saves the folder's uncommitted work to a `rescue/` branch, through a throwaway index. `k-factory recover` prints the same from the database when the page is down.

## Considered Options

- **`/clear`, then `/model`, `/effort` and `/advisor` typed into the running Claude Code.** Saves a launch. But each typed command saves its value as the Owner's default in the user settings, which reaches every Claude Code they run. A switch that stays in one session needs the picker's `s` key, which would be blind keystrokes through tmux, and no hook confirms that a switch took effect. Revisit if Claude Code gains a typed session-only form.
- **Relaunching Claude Code in the same tmux pane.** Keeps one Session per Idea. But a Fresh Stage can open while the last Session still runs, and both should keep going.
- **Relaunching every stopped Session when the Host boots.** Nothing would be sent (ADR 0006), so it would only leave idle processes, and some would resume a turn that was cut off mid-edit before the Owner had looked at the working tree.

## Consequences

- The Session's stored conversation id can differ from its launch id. Every conversation a Session reports is kept, for Recover, and the latest is the one Carry on resumes.
- Each Session open records the conversation it was in, so the History's Stage check (Return Prompts, ADR 0018) asks whether that conversation was at the Stage, not whether the Session was. A conversation started by `/clear` gets the Stage's own Prompt.
- The reported conversation is read every few seconds and again before a Move or a stop. A `/clear` in the last few seconds before tmux dies can be missed; the conversation it started was empty, so resuming the one before loses nothing.
- The launcher's fallback from `--resume` to `--session-id` stays, so a Session always starts. The launcher marks its pane when it falls back, and the `SessionStart` hook records its `source`. A Session's conversation counts as not found only when both say so: the fallback ran and its conversation started afresh (`startup`). The mark alone is not enough, because a resume that ran and later exited with an error also falls back, and that fallback fails at once without starting. The Session stores the fact the first time it is seen, since the next `/clear` overwrites the `source` (#150). A Session whose Claude Code died before its first message also shows the notice when carried on, because Claude Code saved nothing to resume.
- A Session records when it was closed on purpose, so one that stopped by itself (Exited, or Stopped because tmux or the Host went away) is the one that offers Carry on (#149). Sessions closed before that record existed read as Stopped and offer it too; Carry on only opens a new Session, so that does no harm.
- The launcher runs Claude Code as its child and records its exit status in a pane option, because tmux can leave its own exit status empty. A resume ended by a signal is not retried as a fresh conversation, so the signal stays the Session's ending.
- A Prompt waiting for Claude Code to be ready is stored until it is typed, or dropped because its Session stopped first. After a restart, the new Instance types each one once its Session has reported a conversation, reading tmux rather than the ready signal, which the Instance before it may have taken. It waits the same way before typing into any Session it didn't start (#151). A stop lets a paste under way finish and be forgotten. A crash between typing and forgetting can type one Prompt twice; nothing is ever sent, so the Owner sees it in the input.
- A rescue branch is only ever added, never moved or deleted, so saving needs no confirmation.

**Later**: ADR 0068 carries on by itself a Session k-factory saw running that stopped by itself, behind a Switch; "nothing relaunches by itself" no longer holds, and the Carry on Prompt is sent when Claude Code was working on a turn.

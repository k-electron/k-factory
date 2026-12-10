# 27. Every Session starts in Claude Code's focus view

The Owner asked: every session should always start with focus mode turned on (#156). Claude Code's focus view shows the last prompt, a one-line summary of each tool call with edit diffstats, and the final response. In the terminal it needs Claude Code's fullscreen renderer.

## Decision

- Every launch, fresh or resumed, passes `viewMode: "focus"` in the `--settings` it already passes for its hooks (ADR 0006), and starts with `CLAUDE_CODE_NO_FLICKER=1` in its environment, which turns on the fullscreen renderer.
- Both hold for that launch only. Nothing is written to the Owner's own Claude Code settings.
- It is always on, and it is not a Launch option: the Owner said "always" and applied it to every session.

## Considered Options

- **Typing `/focus` once a Session is ready.** It saves the view for every Claude Code the Owner runs, also outside k-factory: the same problem as `/model` (ADR 0026).
- **A Launch option per Stage.** No Stage wants it off, so it would be a setting nobody uses.

## Consequences

- Claude Code draws on the terminal's alternate screen and asks for the mouse. tmux then hands the wheel to Claude Code (`send-keys -M`, by the wheel binding in `src/server/tmux.ts`) instead of scrolling its own history, so a drag on the phone scrolls Claude Code's view, by Claude Code's own step.
- The conversation never reaches tmux's history. When Claude Code exits it leaves the alternate screen, so an Exited Session's pane holds only what was printed after it. The Reading view (ADR 0025) reads the whole conversation from the Transcript instead.
- tmux before 3.7 has no synchronized output, so the fullscreen renderer may flicker more inside tmux than in a terminal of its own.
- The stand-in for Claude Code in tests never draws fullscreen, so only the Host can show how scrolling and an Exited pane look. A failed `--resume` message may also be lost with the alternate screen.

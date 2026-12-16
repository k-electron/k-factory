# 59. Live moves while Claude Code is Working, not while it runs

Ticket 354. A Session was Live from start to exit: its dot rippled and its TopBar's light
travelled whenever it ran and needed nothing from the Owner, so a Session idle at its input, its
turn handed back with a plain-text question, looked exactly like one at work. Storyboards 2, 3, 4
and 5 design the Session to say which. Its grill is `docs/grills/2026-12-14-working-or-your-turn.md`.

## Decision

- **Two words for a running Session** (GLOSSARY): **Working** while Claude Code is at work on a
  turn and needs nothing from the Owner; **Your turn** otherwise, whether it handed the turn
  back, was interrupted, is Waiting, rang the Bell, or hasn't been sent its first message.
- **Live moves only where it means Working** (design language 3.12): the dot's ripple and the
  light along the TopBar's hairline. Live's colour still marks a running Session: its dot stays,
  still, on Your turn. A handed-back turn gets no new motion.
- **The hooks know the turn's edges.** A launch's hooks mark Claude Code's pane `@kf-working` 1
  on `UserPromptSubmit`, and 0 on `Stop`, `StopFailure` and `SessionStart` (but not on
  compaction, which keeps the turn). A subagent's events never change it.
- **The Owner's Escape or Ctrl+C ends a turn.** An interrupt fires no `Stop`. Claude Code's own
  `Interrupt` hook needs v2.1.335, past the pinned 2.1.332 (ADR 0053), so for now the Owner's own
  key, typed in a k-factory terminal as nothing else but that one key, marks the pane 0, as the
  Owner's key ends Waiting (ADR 0020).
- **A Session launched before this reads as Working while it runs**, as it did: its pane has no
  mark, and no mark means Working, so nothing it showed before goes still. Amended by ticket 744:
  no such Session is left, and the rule stays for a pane whose Claude Code is still starting.
- **The sheet's one default Button follows it** (Storyboards 2, 3 and 5): the Session row's open
  action (Open Session, or Answer while Waiting) while Claude Code works or Waits, and the first
  Route once the turn is the Owner's.

## Considered Options

- **Reading the turn from the transcript.** The file can trail the screen (ticket 143), and a
  reply's end isn't marked there the way `Stop` marks it.
- **Claude Code's `Interrupt` hook.** Right, and the way to go once the pin moves to 2.1.335 or
  later: it also sees an interrupt typed outside k-factory, as from a tmux attached by hand.
- **Marking every tool call as Working too.** A `PostToolUse` hook can run after an interrupt,
  so it could mark a turn Working after the Owner's Escape had ended it.
- **A third motion for Your turn.** Principle 18: a handed-back turn is ambient, never a notice,
  and a still dot already says it.

## Consequences

- A Session freshly opened with its Prompt typed in and not sent says Your turn: the Prompt is
  the Owner's to send (ADR 0006).
- Escape pressed while Claude Code works but a menu of its own is open closes the menu, and the
  Session reads Your turn until its next turn starts. Rare, and corrected by the next message.
- An interrupt from outside k-factory's terminals leaves the Session Working until its next turn
  ends, until the pin reaches a Claude Code with the `Interrupt` hook.

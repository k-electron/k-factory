# Retro: ticket 354, a Session says whether Claude Code is Working or it is Your turn (this PR)

**Went well**

- The grill went first and its answers landed before code: GLOSSARY.md gained **Working** and
  **Your turn**, the design language's §3.12 now says Live moves only where it means Working,
  and ADR 0059 records why (docs/grills/2026-12-14-working-or-your-turn.md).
- The turn rides the same road as Waiting and the rate limit: hooks set a tmux pane option
  (`@kf-working`), and the server reads it in the one `list-panes` it already makes, so no new
  poll, file or socket was added.
- The words never move the layout: the Session row keeps room for both words whichever shows,
  and the TopBar's subtitle truncates the Idea's name before it drops the turn. The phone e2e
  checks the TopBar's box doesn't change as the words do.
- The stand-in grew a `/work` command that takes a turn and holds it, so a test can see a turn
  in progress, handed back, and interrupted.

**Went badly**

- Claude Code fires no hook when the Owner interrupts a turn. The `Interrupt` hook arrived in
  2.1.335 and the pin is 2.1.332 (ADR 0053), so the server marks the turn the Owner's when they
  type Escape or Ctrl+C alone. An interrupt Claude Code takes another way (a long Escape held
  from a hardware keyboard that sends it with other keys) would leave the Session reading
  Working until the next prompt. Moving the pin past 2.1.335 lets the hook replace the guess.
- Existing flair tests assumed a running Session always moves. They had to start a turn first
  (`startWork`), and the TopBar test that "types into a live terminal" now types words without
  sending them, since sending would end the turn.
- My #72 PR left Storyboard 2's gap row for #72 in place after it shipped. It is removed here,
  with the rows this ticket closes.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the turn's rules live in one module (`web/src/turn.ts`) used by the TopBar, the
  chip, the Session row and the sheet, rather than each reading `turn` itself. Two doc comments
  ran past the wrap width and were re-wrapped. Kept: the Session row's reserved widths repeat
  the two words as Tailwind `content-[]` literals, since Tailwind needs them in the source.
- Spec: every acceptance criterion has a test. The phone e2e rests the light on a plain-text
  question and starts it again on a message; the sheet's default Button is Open Session while
  Claude Code works and the first Route once the turn is handed back; the words change with no
  layout shift; reduced motion keeps the resting frame; Storyboards 2, 4 and 5's walks pass.
  Beyond the ticket, from the grill: a Waiting Session also leads with Open Session, since the
  Owner's answer is in it.

**Did the UX drift?** No: the words and the default Button come from the Storyboards' steps and
the design language's new §3.2 row.

**Did the way through drift?** No step was added; Storyboard 2 now opens Open Session as the
sheet's default while the Session works, which removes a choice rather than adding one.

**Did the docs drift?** The guide's Check page says how to tell whether Claude Code is working.

The worktree and branch are cleared up with the merge.

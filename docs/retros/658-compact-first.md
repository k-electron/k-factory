# Retro: ticket 658, a Move onto a Continue Stage compacts the conversation first (this PR)

**Went well**

- Decision #652 had already settled the line, the words and the Checkbox, so the grill could
  spend itself on the one open fact: how k-factory knows compaction has finished. Claude Code's
  hooks reference says `SessionStart` fires with source `compact` after one, and k-factory
  already read that source, so a counter on the pane was a small, testable step.
- Owed Prompts were already stored and typed in order (#151, ADR 0035), so the `/compact` is one
  more owed item, and the restart case came almost for free.

**Went badly**

- The first Green run failed four tests: the stand-in's Grill Prompt was still unsent in its
  input, so `/compact` went out joined to it. That is how the real Claude Code would behave too.
  The tests now grill once before the Move, as a real Owner has, and the guide and ADR 0063 say
  to send or clear unsent text first; k-factory never clears the Owner's input.
- The design language listed Checkbox as not in the app; this PR adds shadcn's, flat like the
  other controls, and its specimen.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: `compactNow` keeps both of its waits in one method with one poll interval; the web
  decides "past the line" in one place, `compactsFirst`, used by the Routes, Move to and drops.
  A comment named the decision as `#652` in web code, which the theme test read as a hex colour;
  it says "decision 652" now.
- Spec: every criterion is met. Compose's Send waits behind an owed `/compact`, as it waits
  behind any owed Prompt, so a Send while Claude Code works on a long turn waits for that turn
  and the compaction.

**Findings that affect real use:** none to file. A stopped Session shows no fill, so its Routes
offer no Checkbox; the Move into it compacts only if it was asked to.

**Did the UX drift?** No: one Checkbox on a line that already showed the fill, checked by
default, and words in Move to's note.

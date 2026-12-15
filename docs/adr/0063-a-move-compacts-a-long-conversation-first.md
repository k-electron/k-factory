# 63. A Move onto a Continue Stage compacts a long conversation first

Grill, Spec and Tickets share one conversation, and Review and Retro carry on Build's (the Matt
Pocock Flows' Continue Stages). A long grilling reaches Tickets past the Owner's attention line
(15% of the window, about the 150k-token smart zone), where Claude Code reasons less sharply.
Matt's own advice is to `/compact` at the nearest phase boundary before pushing on; a Move onto a
Continue Stage is that boundary, and k-factory owns it. Decision #652 chose the shape; grilling
the build (docs/grills/2026-12-15-compact-first.md) found how to know when compaction ends.

## Considered Options

- **Leave it to the Owner.** Dropped: the Owner has to notice the fill, type `/compact` with
  instructions, wait, then Move; the boundary is where k-factory already acts.
- **Start a Fresh conversation past the line.** Dropped: the Stages that continue need what the
  conversation decided.
- **Compact on every continuing Move.** Dropped: below the line there is nothing to gain.
- **Offer it past the line, checked, and send `/compact` before the Prompt.** Chosen.

## Decision (#658)

- Past the attention line, the quiet line under a Route that carries on the running Session
  offers **Compact first**, a Checkbox, checked. Move to's note for such a Stage says
  "Compacts, then continues the running Session", and a drop onto it compacts too: both take
  the default. Below the line nothing changes.
- The Move asks the server to compact first. When it carries on a conversation, in its running
  Session or resumed in a new one, it owes a `/compact Keep what the <Stage> Stage needs: the
  decisions made, the open questions and the Issue.` ahead of the Stage's Prompt. A Move onto a
  Fresh Stage ignores the ask.
- The `/compact` is sent, with Enter, once the turn is the Owner's and nothing is Waiting, so it
  neither queues behind work nor answers a dialog. A `SessionStart` hook counts each finished
  compaction on the pane (`@kf-compactions`; Claude Code fires `SessionStart` with source
  `compact` after one). The Stage's Prompt is typed, unsent, once the count has moved, or after
  five minutes if it never does, as a failed `/compact` doesn't report.
- The owed `/compact` is stored with the count it was sent at, so a restart waits for that
  compaction rather than sending another.

## Consequences

- ADR 0006 still holds: a Stage's Prompt is never sent. `/compact` is housekeeping the Owner
  ticked, not new work.
- Text left unsent in Claude Code's input goes with the `/compact`, as it does with Compose's
  Send, and Claude Code then reads it as a message rather than compacting. After a grilling the
  input is empty.
- A stopped Session has no fill to show, so its Routes offer no Checkbox.

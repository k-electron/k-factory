# 20. A Session says when it needs the Owner

Amends ADR 0006: the `--settings` every launch passes now carry the Waiting hooks beside the ready hook.

The board and an Idea's sheet mark a **Session** that is **Waiting** or rang the **Bell**, so the **Owner** can see from a phone which **Idea** needs them (#5). Both are k-bench's, ported with the fixes its history records.

## Decision

- **Waiting** is a tmux pane option that Claude Code's own hooks set and clear. It is set on `PermissionRequest`, on `PreToolUse` for `AskUserQuestion` or `ExitPlanMode`, and on `Elicitation`. It is cleared on `UserPromptSubmit`, `PostToolUse`, `PostToolUseFailure`, `ElicitationResult`, `Stop`, `StopFailure`, and on `SessionStart` unless the source is compaction, which keeps the turn going.
- A subagent's events never clear Waiting. A subagent's permission prompt or MCP question does set it, since a prompt needs the Owner whoever asked (k-bench 0d2c718).
- No hook fires when the Owner denies a tool. So the Owner's own key in a terminal clears Waiting too, in one tmux call, and at most one more for a burst of keys (k-bench ba00861). Only the Owner's own input counts: mouse reports from scrolling, and what xterm.js answers to tmux's queries by itself (marked `automatic`), don't end Waiting. The clear targets the Session's first pane, where Claude Code runs, even when the Owner has split off and focused another.
- The **Bell** is a tmux session option. tmux's `alert-bell` hook sets it only while no client is attached, and a client attaching clears it. A terminal on a **Device** is an attached client, so viewing a **Session** clears its Bell, and a bell rung while it is viewed isn't kept.
- Waiting outranks a Bell. An **Exited** Session needs nothing.
- Both live in tmux, so they survive a server restart. The Session poll that already watches tmux announces a change, so every Device sees it within the poll's interval.

## Considered Options

- **Claude Code's `Notification` hook.** Rejected: for a permission prompt it fires about six seconds late (k-bench).
- **Working and Idle as well.** Not asked for in #5; the same hooks could carry them later.
- **Reading the screen for a prompt.** Rejected: it breaks whenever Claude Code's wording changes.

## Consequences

- Claude Code started outside k-factory in a Session's pane has no hooks, so it never shows Waiting. Its Bell still shows.
- Typing into a Waiting Session from a terminal costs a tmux call per key burst.
- A key the Owner presses just as Claude Code shows a new prompt can clear that prompt's Waiting, as in k-bench. The next hook sets it right again.
- Telling the Owner's input from automatic input reads an xterm.js internal (`web/src/xtermInput.ts`), so an xterm.js upgrade means checking there.

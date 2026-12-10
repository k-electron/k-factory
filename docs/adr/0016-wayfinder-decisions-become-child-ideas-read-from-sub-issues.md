# 16. Wayfinder decisions become child Ideas, read from sub-issues

Amends ADR 0015: not every sub-issue is a Ticket.

Matt Pocock's `/wayfinder` charts a map for an effort too big for one session. It files each decision as a sub-issue of the map, labelled with its kind (`grilling`, `prototype`, `research` or `task`), and links decisions that depend on each other with blocked-by. The Flows model (#98) has each decision run on its own short Flow, as a child of the map's Idea (#91).

## Considered Options

- **Treat every sub-issue as a Ticket.** Dropped: a decision is worked in its own Session on its own Flow, and a Ticket is not.
- **Only issues the board opened become children.** Dropped: `/wayfinder` runs in Claude Code and files the decisions itself, so the board has to find them on GitHub.
- **Count children from the board's Ideas.** Dropped: a decision closed before the board saw it would never be counted. The count comes from the sub-issues list on GitHub instead.

## Decision (#91)

- When a sync reads an open Idea's sub-issues (ADR 0015), a sub-issue labelled `wayfinder:grilling`, `wayfinder:prototype` or `wayfinder:research` is a **child Idea** on Decide, Prototype or Research. One labelled `idea` is a child too. Anything else, a `task` included, stays a Ticket.
- An open child Issue that no Idea has yet becomes an Idea. A `stage:` label places it, as for any Issue. With no label, it starts at its Flow's first Stage, or waits in the Idea queue if it names no Flow. k-factory labels it `idea`, so the Workspace's read of its Issues includes it from then on.
- The parent keeps how many of its children's Issues are closed, out of all of them on GitHub. Amended by #159: a decision added on the board counts as well while its Issue hasn't opened or hasn't gone under the parent's, so a sync in between doesn't take the board's count back. The card shows "N of M children done". While any child is open, the sheet says how many are, and its Routes stay outlined. Nothing refuses them, because the Owner may move on anyway.
- A child stops being one when it leaves its parent's sub-issues or its parent is deleted. A Done parent's sub-issues are still read while it has open children.
- A child keeps the open issues it is blocked by, read from its own Issue. While it has any, a Move, a Route or Finish answers 409 and names them. Its chip shows a lock and can't be dragged. Its sheet says what it waits on and disables the Stage picker.
- The Owner can add a decision to an Idea that has an Issue, from its sheet: a title and the Flow it runs on, Decide first. It starts that Flow under its parent, and its Issue opens labelled `idea` and the matching `wayfinder:` label, then goes under the parent's Issue as a sub-issue, as `/wayfinder` would file it. If it can't go under, the Issue stays, the child keeps its parent and says why, and each sync tries again. A Done Idea takes no new decision.

## Consequences

- A Flow is found by its name. Renaming Decide, Prototype or Research in Settings (#100) would stop decisions from landing on it.
- Decide's wayfinder bookkeeping, and a finished child's answer landing on its parent, come later (#98's open items).

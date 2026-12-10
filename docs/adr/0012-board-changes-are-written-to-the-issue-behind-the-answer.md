# 12. Changes to an Idea are written to its Issue behind the answer

GitHub is the record of every Idea (#81, #82, ADR 0011), so a change the Owner makes in k-factory has to reach the Idea's Issue: where the Idea is, and what it says (#87).

## Considered Options

- **Make the Move or edit wait for GitHub.** The fake repo would show the change the moment the request answers. Dropped for the reason ADR 0011 gave for adding: gh can take seconds, or a minute when the network hangs, and a Move made from a phone should land at once. A Stage rename would wait on every Idea at that Stage.
- **Write the whole Issue each time.** Dropped: an agent working the Idea writes the spec into the Issue's body and adds labels of its own, and a full write would undo them.

## Decision (#87)

- A Move, a Route or a Finish shows the Idea's place on its Issue: one `stage:<slug>` label, where the slug is the Stage's name in lower case with its words joined by hyphens, and no `stage:` label in the Idea queue or once Done. A Done Idea's Issue is closed as completed; any other Idea's Issue is open, so a Move back from Done reopens it.
- Each label is added or taken off on its own, so labels other than `stage:` ones stay, even one added meanwhile. The state is written only when it differs.
- Editing an Idea's title or notes sets the Issue's title or body, and nothing else.
- Renaming a Stage relabels the Issue of each Idea at it. A Done Idea is at no Stage, so it is left alone.
- Each write runs behind the answer, after the Issue has opened and after the Idea's earlier writes, and writes what the Idea is when it runs. Stopping the server waits for writes still running.
- An Idea with no Issue writes nothing, so a Workspace with no GitHub repo makes no gh calls for it beyond what ADR 0011 already makes. A write that fails is logged; trying it again is the sync loop's (#89).

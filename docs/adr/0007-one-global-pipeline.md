# 7. One global Pipeline; Workspaces override only Launch options; Done is not a Stage

There is one Pipeline, whose Stages are added, removed, renamed, reordered and edited in Settings; a Workspace can override any Launch option of any Stage and nothing else, and a finished Idea is Done, off the Pipeline. The owner wants the Stages editable "on the global level", per-Workspace Stages "maybe eventually", and the defaults to follow Matt Pocock's process: Grill, Spec, Tickets, Build, Review. (Since #83 the defaults follow his full AI-DLC; see ADR 0009. Since #99 Flows run through the one set of Stages; see ADR 0010.)

## Considered Options

- **Per-Workspace Stages and Prompts now.** Deferred, as the owner asked.
- **A Done Stage** (first slice). Dropped: a Stage opens Sessions, which a finished Idea never needs.

## How Done works (#23)

- An Idea is in the Idea queue, at a Stage, or Done. Done is `doneAt` on the Idea, with no Stage.
- An Idea at any Stage can be finished (`POST /api/ideas/:id/finish`); until #62 only the last Stage could finish, see ADR 0009. Finishing is recorded as a Move ("Review → Done"), opens nothing and, like every Move, stops no Session. Since #84 Finish (and a Route to Done) takes `stopSessions` to stop them too, the board asks which when the Idea's Sessions run, and a Session still open for a Done Idea carries `finished`.
- A Done Idea comes back with an ordinary Move, recorded as "Done → …". It keeps its Issue.
- Done Ideas show in a collapsed Done list under the Idea queue, newest first.
- An install that had a Done Stage loses it: its Ideas become Done, each with a Move recorded from that Stage, and its Overrides go with it.

# Retro: spec #140, dual mode (PR #211)

First spec built with implement-spec: an integration branch, one fresh implementer per ticket in its own worktree, a merger, then one two-axis review and one fixing pass.

**Went well**

- Five tickets in parallel with few conflicts: implementers were told which shared files the others touch, and ReadingView was left to one ticket.
- The #145 implementer flagged that Send in the Compose field could answer a Claude Code dialog unseen. The Spec review confirmed it, and the fix refuses on the server (409) as well as turning Send off. The Owner then confirmed dialogs go to the terminal.
- One fixing pass cleared every Standards finding (ADR 0034, flat notices, one storage helper, one event stream).

**Went badly**

- Two implementers committed the `node_modules` and `.runtime` symlinks, because `.gitignore` listed them with a trailing slash, which only matches folders. The merger had to unpick them.
- The live feed made an earlier e2e (`reading-waiting-phone`) compare a box that now grows by 1 px; fixed by checking only where the turn starts.
- Ticket agents ran on Opus, not the Sonnet-with-Opus-advisor the Owner uses, because this environment doesn't offer Sonnet.

**UX drift:** caught in review (two default Buttons, a shadow on a page notice, a layout shift from the Compose note), all fixed before merge.

**Change**

- `.gitignore` lists `node_modules` and `.runtime` without slashes. Implementer briefs say to check `git status` before each commit.

This retro is in the first PR after the merge it covers.

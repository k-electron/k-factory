# 15. An Idea's Tickets are read from its Issue's sub-issues

The Tickets stage splits an Idea's spec into tickets, which Matt's to-tickets skill files as sub-issues of the Idea's Issue, with blocked-by links between them. The board should show them as a checklist (#90, model in #74: "tasks on the idea") without becoming a second place to manage them.

Amended by ADR 0016: a wayfinder decision's sub-issue is a child Idea, not a Ticket.

## Considered Options

- **Parse a task list out of the Issue's body.** Dropped: to-tickets files real issues, and agents close those, not checkboxes in a body.
- **Store tickets as board rows the Owner edits.** Dropped: it would be a second record next to GitHub's (#81), and closing or reordering would have to sync both ways.
- **Read the blocked-by links from the sub-issues listing.** Dropped: GitHub's listing gives each sub-issue's state and order, but not what blocks it. Each ticket's `dependencies/blocked_by` is read instead.

## Decision (#90)

- An Idea's **Tickets** are the sub-issues of its Issue, in GitHub's order, minus any labelled `idea`: those are child Ideas (#91), shown as Ideas of their own.
- Each sync reads them for every Idea that has an Issue and isn't Done, after reconciling (ADR 0013). For each open Ticket it reads what blocks it and keeps the open blockers, as "waits on".
- They are kept on the Idea as read and shown read-only: a Ticket is closed or reordered on GitHub, by the agent working it or by the Owner, and each one links there.
- Every read sends the ETag of its last answer, so an unchanged repo answers 304 and costs no rate limit (ADR 0013). A failed read shows as the Workspace's sync error; the other Ideas are still read.
- The card shows "N of M done" under the title; the sheet lists the Tickets: ticked when closed, locked with what each waits on, each with a link to its issue.

## Consequences

- A sync costs one read per open Idea plus one per open Ticket, each usually a 304. A Workspace with many open Tickets spends more requests per minute, but not more rate limit.
- Child Ideas need the `idea` label to stay out of the checklist, which #91 gives them.

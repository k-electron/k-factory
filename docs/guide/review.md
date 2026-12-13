# Review

See what an agent did, and whether it is good, before the work moves on. You do it several
times a day, from an Idea's sheet, so you judge the work by its evidence rather than by a claim
that it went well. The words in bold are defined in the [glossary](../../GLOSSARY.md).

## Open an Idea's sheet

On a Workspace's board, tap an Idea's chip. Its sheet opens over the board.

<img alt="An Idea's sheet on a phone: Export to CSV at the Build stage, with Move to Review at the top, its Stage, Title, Notes and Issue, and three Tickets, one ticked, one open and one locked while it waits on another" src="../screenshots/idea-sheet-light.png" width="300">

From the top:

1. Its title, Stage and Workspace.
2. Its Routes: the Moves its Stage offers next, the first one in blue (see [Steer](steer.md)).
3. **Stage**, **Title** and **Notes**, which you can change here.
4. **Issue**: the number of its Issue in the Workspace's repo on GitHub, where its spec and
   discussion live.

## Check its Tickets

When the agent has split the work into sub-issues, the sheet lists them as **Tickets**, in
GitHub's order, with how many are done
([ADR 0015](../adr/0015-an-ideas-tickets-are-read-from-its-issues-sub-issues.md)).

- A ticked Ticket is closed on GitHub.
- A locked one waits on another issue, which it names.
- Tickets are closed on GitHub, not on the board. The chip shows the count too, like "1 of 3
  done".

## Follow its Child Ideas

A wayfinder map splits a big Idea into decisions, each a **Child Idea** run on Decide,
Prototype or Research
([ADR 0016](../adr/0016-wayfinder-decisions-become-child-ideas-read-from-sub-issues.md)).

<img alt="The Wayfinder Flow's Metro line on a phone: Onboarding tour at Chart, saying 1 of 3 children done, and Search everything at Wayfind" src="../screenshots/children-light.png" width="300">

- The parent's chip says how many of its children are done, and its sheet how many are still
  open.
- A child's chip names its parent. One blocked by an open issue is locked, and its sheet says
  what it waits on; it can be Moved once that issue closes.

## Read its History and past conversations

- **History**, near the bottom of the sheet, lists the Idea's Moves and each time a Session was
  opened for it, in order, with the Route's name where one was taken. Each row's time reads as
  minutes or hours ago within a day, then as its date and time ("12 Dec, 09:30").
- The running Session's row opens its page: read what the agent said in the Reading view (see
  [Answer](answer.md)).
- **Recover** lists every conversation the Idea has had, newest first, each with its Stage, its
  state and its last reply. Open one to read it in the Reading view, and carry on in it from
  there if the work needs more. When work is stuck or lost, see [recovery](../recovery.md).

## Look at the code on GitHub

The agent's branch and pull request are in the Workspace's repo on GitHub, beside the Idea's
Issue. Review them there as you would any pull request.

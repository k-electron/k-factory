# Review

See what an agent did, and whether it is good, before the work moves on. You do it several
times a day, from an Idea's sheet, so you judge the work by its evidence rather than by a claim
that it went well. The words in bold are defined in the [glossary](../../GLOSSARY.md).

## Open an Idea's sheet

<p>
  <img alt="The Export to CSV sheet on a phone at the Build stage, its Session row in the spotlight, with Read more and Open Session" src="../screenshots/sheet-phone-light.png" width="250">
  <img alt="The Export to CSV sheet on a desktop at the Build stage, its Session row in the spotlight, with Read more and Open Session" src="../screenshots/sheet-desktop-light.png" width="500">
</p>

On a Workspace's board, tap an Idea's chip. Its sheet opens over the board.

It is in the order you use it, what the agent did first:

1. Its title, Stage and Workspace.
2. **Its latest Session**: whether it is running, waiting for you, Exited, Stopped or Closed, its Stage and
   model, and the first three lines of the agent's latest reply. **Read more** opens the whole
   conversation in the Chat view; **Open Session** opens its page (**Answer** while it is
   waiting for you, straight into the terminal, where you answer). Stop, Close and Carry on are
   on this row too.
3. A change that wasn't applied, if GitHub kept its own value (see [Intervene](intervene.md)).
4. **On GitHub**: its **Issue**, with its title, where its spec and discussion live; from its
   first Session in a git Workspace, the **branch** of its own worktree (below); once a pull
   request closes the Issue, its **branch** and its **PR**, with the PR's state (Open, Merged or
   Closed) and, under the PR, how its checks stand on its newest commit: **Checks passing**,
   **Checks running** or, in red, how many are failing. Each row opens GitHub in a new tab. To link the Idea to another Issue, tap
   **Change** on the Issue's row and type its number (`#41`, or `owner/repo#41` for another
   repo); it saves when you leave the field. An Idea with no Issue says why and shows the field.
   On GitHub sits here once a pull request closes the Issue, or when its Issue row has
   something to say; until then it sits under the fields, since the Issue alone is a link out.
5. Its Routes: the Moves its Stage offers next, the first one in blue (see [Steer](steer.md)).
6. Its progress: its Tickets and its Child Ideas (below), with **Add decision**.
7. **Move to**, for any other place. It sits under the Routes when there is no progress to
   show, and a queued Idea's sits under its fields.
8. **Title** and **Notes**, then On GitHub when it sits under them.

Each group in the sheet, such as On GitHub, Tickets, Children and History, is named in small grey
capitals, with its count on the right where it has one, like **1 of 3 done**.

## Check its Tickets

<p>
  <img alt="The Export to CSV sheet on a phone, its three Tickets in the spotlight, one of them done" src="../screenshots/tickets-phone-light.png" width="250">
  <img alt="The Export to CSV sheet on a desktop, its three Tickets in the spotlight, one of them done" src="../screenshots/tickets-desktop-light.png" width="500">
</p>

When the agent has split the work into sub-issues, the sheet lists them as **Tickets**, under
its Routes, in GitHub's order, with how many are done. Tap **Tickets** to fold the list to its
count; this phone or laptop remembers it for every Idea
([ADR 0015](../adr/0015-an-ideas-tickets-are-read-from-its-issues-sub-issues.md)).

- A ticked Ticket is closed on GitHub.
- A locked one waits on another issue, which it names.
- An open one that nothing blocks has **Build**, a hammer, which builds it in its own Session (see
  [Build one Ticket on its own](steer.md#build-one-ticket-on-its-own)).
- Tickets are closed on GitHub, not on the board. The chip shows the count too, like "1 of 3
  done".

## Follow its Child Ideas

<p>
  <img alt="The Wayfinder Flow on a phone: Onboarding tour at Chart in the spotlight, saying 1 of 3 children done" src="../screenshots/children-phone-light.png" width="250">
  <img alt="The Wayfinder Flow on a desktop: Onboarding tour at Chart in the spotlight, saying 1 of 3 children done" src="../screenshots/children-desktop-light.png" width="500">
</p>

A wayfinder map splits a big Idea into decisions, each a **Child Idea** run on Decide,
Prototype or Research
([ADR 0016](../adr/0016-wayfinder-decisions-become-child-ideas-read-from-sub-issues.md)).

- The parent's chip says how many of its children are done, and its sheet how many are still
  open.
- The parent's sheet lists its children under **Children**, with GitHub's count, under its
  Tickets: each row shows the child's Flow, where it is and what it waits on. Tap a row to open
  that child's sheet in the same sheet, at the child's own address. Back returns to the parent's
  sheet, and Back again to the board; Close goes straight to the board. Fold the list as you fold
  the Tickets.
- To add one yourself, tap **Add decision** under the Children (under Progress, on any sheet
  whose Idea has an Issue and isn't Done). **New decision** opens over the sheet: type the
  decision, pick what it **Runs on** (Decide, Prototype or Research, each with a line on what it
  answers) and tap **Add decision**. Its Issue opens under the Idea's, and its row joins the
  Children. Cancel, Back or a tap outside closes it and keeps what you typed for next time; if
  the add fails, it stays open with your words and says why.
- A child's chip names its parent, and so does its sheet, under its title: **Under {parent}**,
  a link to the parent's sheet. One blocked by an open issue is locked, and its sheet says
  what it waits on; it can be Moved once that issue closes.
- A child that hasn't had a Session yet leads its sheet with **Start Session**, its one blue
  button: it opens the Stage's Session with its Prompt typed in, for you to read and send.

## Read its History and past conversations

<p>
  <img alt="The Keyboard shortcuts sheet on a phone, its History in the spotlight: from the Idea queue to Review, and the Session at Review" src="../screenshots/history-phone-light.png" width="250">
  <img alt="The Keyboard shortcuts sheet on a desktop, its History in the spotlight: from the Idea queue to Review, and the Session at Review" src="../screenshots/history-desktop-light.png" width="500">
</p>

- **History**, near the bottom of the sheet, lists the Idea's Moves and each time a Session was
  opened for it, in order, with the Route's name where one was taken. A Session's row ends in
  its one state badge, as at the top of the sheet. Each row's time reads as
  minutes or hours ago within a day, then as its date and time ("12 Dec, 09:30").
- The latest Session's controls are on its row at the top of the sheet; History keeps the
  record, with controls only for an older Session.
- **Recover**, at the foot of the sheet once the Idea has had a Session, lists every
  conversation the Idea has had, newest first, each with its Stage, its
  state and its last reply. Open one to read it in the Chat view, and carry on in it from
  there if the work needs more. When work is stuck or lost, see [recovery](../recovery.md).

## Where an Idea's work happens

In a Workspace whose folder is a git repo, each Idea works in its own **worktree**: Claude Code
makes it at the Idea's first Session, under `.claude/worktrees/` in your repo, on its own branch,
`worktree-idea-41-dark-mode` for Issue #41 "Dark mode", from your default branch. Every Session
of the Idea runs there, so two Ideas can build at once without touching each other's files, and
your own checkout stays as you left it. The sheet shows the branch under On GitHub from that
first Session. A worktree is a fresh checkout: files your repo ignores, such as `.env`, are
copied in only when a `.worktreeinclude` file at its root names them, as in Claude Code's own
worktrees. **Finish** removes the worktree and its branch when nothing in it is unsaved and
every commit is merged or pushed; otherwise both stay, for
[Recover](intervene.md). An Idea that had Sessions before its Workspace was a repo keeps the
Workspace's folder
([ADR 0061](../adr/0061-each-idea-works-in-its-own-worktree.md)).

## See the running app

When the agent starts the project's dev server, Claude Code prints its address on the Host,
such as `http://localhost:5173/`. Tap that link in the Session's **Chat view**: it opens the
**Preview**, the app as it runs on the Host, at `https://<your-host>.<tailnet>.ts.net:10000/`
on your tailnet, behind the same login as k-factory. The Preview shows the app you opened last;
tap another address to switch. If nothing answers there, it says so: ask the agent to start the
dev server, then reload. Addresses in the TUI view aren't links
([ADR 0064](../adr/0064-the-running-app-opens-on-the-preview.md)).

## Look at the code on GitHub

<p>
  <img alt="The Export to CSV sheet on a phone, On GitHub in the spotlight: its Issue, its branch and its pull request with checks passing" src="../screenshots/on-github-phone-light.png" width="250">
  <img alt="The Export to CSV sheet on a desktop, On GitHub in the spotlight: its Issue, its branch and its pull request with checks passing" src="../screenshots/on-github-desktop-light.png" width="500">
</p>

The agent's branch and pull request are in the Workspace's repo on GitHub, beside the Idea's
Issue. Once the pull request says it closes the Issue ("Closes #43" in its description), the
sheet's **On GitHub** rows lead to both: tap **PR** to review it there as you would any pull
request, or the branch to browse its code. k-factory reads them on each sync with GitHub
([ADR 0056](../adr/0056-an-ideas-pull-request-is-the-one-that-closes-its-issue.md)); if several
pull requests close it, the sheet shows an open one first, then a merged one.

Under the PR, the row says how the checks GitHub ran on its newest commit stand, as of the last
sync: **Checks passing**, **Checks running**, or how many are failing, in red, so you know
before you open it whether CI is green. A PR with no checks says nothing about them; open it
to see each check's log.

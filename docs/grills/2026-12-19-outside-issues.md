# Grill: issues someone else opens reach the board by the Owner's label (ticket 879)

19 Dec 2026. Grilled with `/grill-with-docs` and `/domain-modeling` by an agent standing in for
the Owner, from decision ticket 879 and its map 649, VISION.md, PRINCIPLES.md (1, 2, 4),
`docs/ux-principles.md` (2, 17, 18), GLOSSARY (Issue, Idea queue, Flow, Child Idea), the
installed `/triage`, `/ask-matt` and `/setup-matt-pocock-skills` skills, `docs/agents/issue-tracker.md`,
the README's Feedback section, and the code on `main` (`github.ts`'s `readIdeaIssues` and
`fromRest`, `reconcile.ts`'s `reconcile`, `arrive`, `adopt` and `startOnFlow`, `issue-sync.ts`'s
`takeSubIssues`, `pipeline.ts`'s Triage Stage and Flow). The agent's calls are marked **(call)**.

## The Owner's asks, summarized

k-factory is to run Matt Pocock's whole AI-DLC for the Owner's projects, from the phone, and
`/triage` is one of its on-ramps. Grills run without the Owner unless a decision is monumental.
Keep it small and practical. Nothing leaves the tailnet, and nothing reaches the Owner from
outside the app.

## What is there today

- **The board reads only `idea` Issues.** `readIdeaIssues` lists the repo's Issues labelled
  `idea`, open or closed, and drops pull requests. `reconcile` turns an open one that no Idea has
  into a new Idea, placed by its `stage:` label, or in the Idea queue with none. So an issue
  anyone opened already reaches the board the moment the Owner labels it `idea` on GitHub, and
  lands in the Idea queue.
- **Outsiders can't label.** On GitHub only someone with triage access or more sets labels, and
  neither repo has an issue template that sets one. So the `idea` label is always the Owner's (or
  a collaborator's) word.
- **The Triage Flow exists**: Triage, Implement, Review, Retro, described as "An Issue someone
  else opened". Triage's Prompt is `/triage {{issue}}`, then the Idea's title and notes. Its notes
  are the Issue's body, which here someone else wrote. Implement's and Review's Prompts carry no
  notes.
- **A precedent for landing on a Flow.** A child Idea adopted from a map's sub-issue starts at the
  first Stage of its decision's Flow (`adopt`, `startOnFlow`), with no Session until one is
  opened, and the next sync writes its `stage:` label.
- **Who counts as someone else.** Matt's tracker config lists external pull requests as those
  whose `author_association` isn't `OWNER`, `MEMBER` or `COLLABORATOR`; the REST issue carries
  the same field, so no extra read is needed. Its flag for pull requests as a request surface is
  off, and setup says to leave it off.
- **What has arrived so far.** Read on 19 Dec: neither of the Owner's public repos has ever had an
  issue from outside. Every item from outside is a Dependabot pull request.

## Questions and answers

1. **Should outside issues reach the board at all?** Yes, but only on the Owner's word: `/triage`
   is the on-ramp the Triage Flow was made for, and it needs the issue as an Idea. **(call)** The
   Owner's word is the `idea` label, which already works; k-factory adds no list or count of
   unlabelled issues now. Neither repo has had one, GitHub's own notifications already tell the
   Owner when one comes, and principle 2 (the Owner steers) rules out bringing them on
   unasked. An in-app list waits until outside issues actually arrive.
2. **What is an outside issue?** **(call)** An issue whose `author_association` isn't `OWNER`,
   `MEMBER` or `COLLABORATOR`, the test Matt's skills use, so k-factory and `/triage` agree. A
   bot that opened an issue counts too: its issue is raw input like any other. GLOSSARY gains
   **Outside Issue**.
3. **Where does one land once labelled?** **(call)** At Triage on the Triage Flow, when it has no
   `stage:` label, as a child Idea lands on its decision's Flow, with no Session until the Owner
   opens one. A `stage:` label still places it, as for any Issue. Where the Triage Flow or its
   first Stage is gone, it waits in the Idea queue as now. An issue the Owner wrote keeps landing
   in the Idea queue. The Owner Moves it elsewhere if Triage isn't right; a Move undoes it.
4. **Should Triage's Prompt type the issue's body?** **(call)** No. `/triage` reads the whole
   issue itself, so the body adds nothing, and typing a stranger's words into the Owner's input
   makes them read as the Owner's message. Triage's default Prompt becomes `/triage {{issue}}`
   then the title line, the shape of Implement's. Moved onto a Flow that types notes, the Owner
   sees the Prompt before sending it, as now.
5. **Spam?** It never reaches the board: nothing comes on without the label, and an outsider
   can't set one. Nothing to build.
6. **A duplicate of an Idea already on the board?** `/triage` checks for redundancy itself and
   closes it as `wontfix`; a closed Issue makes its Idea Done, keeping its History, as now.
   Nothing to build.
7. **A pull request from outside?** It stays off the board: the read drops pull requests even
   when labelled `idea`, the tracker flag is off, and the README asks for an issue instead.
   **(call)** No change.
8. **An outside issue the Owner makes a sub-issue of a map?** It is adopted as a child, or read
   as a Ticket, by the sub-issue rules, which already decide its Flow. **(call)** The new rule
   covers only an issue that arrives on its own.
9. **An outsider edits the issue later?** The Idea's title and notes follow GitHub, as for any
   Issue. With question 4, no default Prompt on the Triage Flow types the notes.

## Plan

- **Ticket A (grill):** an Outside Issue labelled `idea` with no `stage:` label starts at Triage
  on the Triage Flow. Files: `github.ts` (read `author_association` into `GitHubIssue`),
  `reconcile.ts` (`arrive` for a new top-level Idea from an Outside Issue calls `startOnFlow` with
  the Triage Flow). Red first in the reconcile tests. Guide: `docs/guide/capture.md` gains how an
  issue someone else opened reaches the board.
- **Ticket B (direct):** Triage's default Prompt leaves out `{{notes}}`. File: `pipeline.ts`, with
  its test.
- **GLOSSARY:** **Outside Issue**, added here.
- **ADR:** none. Every call is a two-way door, and this record holds the reasons.

Flagged: nothing monumental. It reads nothing new from GitHub, sends nothing off the tailnet, and
changes only where a labelled Issue lands and what one default Prompt types.

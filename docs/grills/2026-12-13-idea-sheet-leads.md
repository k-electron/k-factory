# Grill: the Idea sheet leads with what its agent did (#179)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #179, Storyboards 2, 5, 6, 8, 11 and 13, design language §1.5,
§1.6, §2.3, §2.4, §3.7 and §3.9, ux principles 3, 4, 13 and 25, ADRs 0035, 0044, 0047 and 0048,
the outside review of Storyboards 5 to 9 answered in #442, and the code on `main`. The calls the
agent made are marked **(call)**. Triage flagged clashes to settle here first, with #257, #363
and #367.

## Questions and answers

1. **Is #179 one change?** No **(call)**: it splits into three tickets under it. The Session row
   first, with the latest reply and the Session's controls; Progress, with the Tickets and the
   Child Ideas folding open, each child opening its sheet; and On GitHub's branch and PR rows,
   which need the Host to read the PR linked to the Idea's Issue, a server change of its own. The
   first two change the sheet's order together, so one pull request builds both; #403 (a child's
   sheet at its own address) needs only the second.
2. **What order does the sheet take?** The job's order (#179, Storyboard 5 step 2): the header;
   the latest Session's row; a change that wasn't applied; what the Idea waits on; the Moves (the
   Routes and the Stage picker); Progress (Tickets, then Children); the fields (Title, Notes,
   Issue); Add decision; opening a Session by hand; History; Recover and Delete. The sections rise
   in that order, a stagger step apart, the Session row first (Storyboard 5, Decoration).
3. **What does the Session row hold?** The Idea's latest Session, whatever its state (Storyboard 2
   step 2, Storyboard 11 step 3): its state badge (Running, Exited, Stopped, Closed) and Waiting or
   Bell, "Session at {Stage} · {model}", its context fill while it runs, why it ended where Carry
   on applies, the first three lines of the agent's latest reply, and Read more. An Idea that has
   never had a Session shows no row.
4. **Which controls sit on the row, and which stay in History?** The latest Session's: its open
   action, Stop (or Close while Exited) and Carry on, at target size (44 px on a coarse pointer).
   History keeps its rows as the record, with controls only for a Session that isn't the latest
   (Storyboard 2, "the newest Session's controls are on its row only"). **(call)** The outline
   `Terminal` in "open a Session" goes too, since the row's open action replaces it (principle 25,
   one thing, one control).
5. **What is the row's open action called?** `Open Session`; while the Session is Waiting it reads
   `Answer` and opens the Terminal view, where a dialog is answered (ADR 0035, Storyboard 3).
6. **Which Button is the sheet's default?** Not this ticket's (settles the clash with #257).
   **(call)** The row's open action stays outline and the Routes keep their default as built; #257
   owns the rule (Answer, Open Session, Start {Flow}, Start Session, the first Route; none while
   children are open) and the fold of the manual open, with #354's working signal and #367's
   Start Session as its cases. Building half the rule here would leave two rules in the code.
7. **Where does a change that wasn't applied go?** Right after the Session row (Storyboard 13 step
   2, "after a Waiting Session's row, which outranks it"), as built otherwise: its words and
   Dismiss. #363 restyles it and adds Keep GitHub's and Use mine (settles the clash with #363).
8. **Where does the latest reply come from?** **(call)** The Session's latest Transcript page, read
   by the browser as the Reading view reads it: its last reply. No new Host API. It is read again
   whenever the Host says the Session changed (its context fill, attention or state), rather than
   by the Transcript follow, which serves one reader per Device and belongs to the Reading view
   (beside a wide terminal both show at once).
9. **Does the reply move the sheet as it lands?** No **(call)**: it sits in a slot of three lines'
   height, clamped to three lines (§1.6 rule 3). Before Claude Code has replied the slot says "No
   reply yet."; a Transcript that can't be read says why in it.
10. **Where does Read more go?** The Session's page in the Reading view, `/s/:id?view=reading`
    (Storyboard 5 step 3), whatever view the Device chose last.
11. **What does the row look like?** Flat on `shade-band`, radius 10 px, no shadow (§1.5, "nothing
    stands higher inside what floats"; #442, miss 2). Its look never changes with the Session's
    state.
12. **What does Progress show?** "Tickets, 1 of 3 done" and "Children, 0 of 1 done", each a
    Collapsible row with its count (§2.3), the Tickets as built under it and the Child Ideas as
    Item rows (§2.4): the child's Flow dot, its title, where it is (its Stage, the Idea queue or
    Done) and what it waits on. The whole row is the target and opens the child's sheet.
13. **Folded or open by default?** **(call)** Open, and the Device remembers a fold for every Idea
    sheet (§3.9). Progress sits under the verdict, so an open list never pushes the evidence or the
    verdict out of the first screen, which is what the outside review's density finding (#442,
    miss 1) asks the first screen to hold; folded, each list is one row.
14. **How does a child's sheet open, for now?** **(call)** In the parent's place: the sheet's Idea
    changes and its address with it, in place of the parent's entry, so Close and Back still go to
    the board. #403 gives the child's sheet an entry of its own (Back to the parent's sheet) and
    the content's cross-over (§1.6 rule 5).
15. **Does "Under {parent}" on a child's sheet come with it?** No: #367's (settles the clash).
16. **Does Add decision move under the Children?** Not yet **(call)**: #255 turns the open form into
    a Button and a Dialog under the Children (Storyboard 8). The open form, about 270 px, stays
    below the fields, so Progress doesn't grow by a form.
17. **And the Issue?** It stays a field among the fields until #256 makes it On GitHub's first row.
18. **Does the first screen still fit?** Storyboard 5's arithmetic holds with less: no On GitHub
    rows yet, a Session row of about 130 px. The phone e2e holds the Session row's Read more and the
    Routes in the first screen of a 390 × 844 phone.

## Tickets

1. #454: the Idea sheet opens on its latest Session: its state, latest reply, Read more and
   controls (Q2 to Q11).
2. #455: a sheet's Progress lists its Tickets and Child Ideas, folding, each child opening its
   sheet (Q12 to Q16). Blocked by #454; #403 is blocked by it.
3. #456: the Idea sheet shows its branch and PR under On GitHub (Q1). Blocked by #454.

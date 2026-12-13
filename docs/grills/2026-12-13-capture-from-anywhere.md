# Grill: capture an Idea from anywhere (#369)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #369, Storyboards 1, 2, 10, 14 and 20, design language §1.7,
§2, §2.1, §3.1, §3.4, §3.5 and §3.8, ux principles 4, 8, 11, 12, 15 and 19, ADRs 0041, 0047 and
0048, and the code on `main`. The calls the agent made are marked **(call)**. The ticket named
two questions to settle first: what `/capture` is, and which Workspace the Select opens on for an
Owner who hasn't added an Idea on this Device yet. A third surfaced while reading: Storyboard 14
and Storyboard 20 both put their create in Home's TopBar.

## The Intent

Intent 20, Capture an Idea from anywhere (Capture): several times a day, on a phone, one hand,
the thought fading in seconds; a mistake costs a delete and an add (principle 9). Storyboard 20
is the frame; this grill closes what it left open and the Storyboard now says so.

## Questions and answers

1. **Is `/capture` a place or a Dialog's address over Home?** A Dialog's address over Home.
   **(call)** Storyboard 20 says the Dialog "is no page", and §2.1 makes a Dialog the way to create
   something small, never a place. Principle 11 still holds: the capture has an address the Owner
   can bookmark or add to the home screen. The address opens Home with the Dialog up, as a step
   over Home that the phone's Back undoes, the way the New Workspace Dialog is (ticket 402): the
   app puts `/` in the address's place and adds the Dialog's step over it. So Done, Close, Escape
   and Back all leave Home at `/`, and nothing is left behind in history. A reload while it is up
   keeps it up, as the step lives in the history entry. `Route` gains nothing: `/capture` already
   reads as Home, so the address list in §3.1 gains a line and `route.ts` is untouched.
2. **And `/capture` with no Workspace yet?** Home's first run, with no Dialog: there is nowhere to
   add an Idea, and the Empty's New Workspace is the way on (Storyboard 20, Empty).
3. **Which Workspace does the Select open on?** On the Session page, the Session's Workspace,
   always. On Home, the Workspace this Device last added an Idea to, from the Dialog or a board's
   field alike. **(call)** With none yet on this Device, or one that has gone, the first Workspace
   card on Home, the one the Owner sees first (principle 22, recognition). An Idea carries no time
   it was added, so "last added to" is the Device's own memory (principle 15), kept like the other
   Device values (§3.9).
4. **Both Storyboard 14 and Storyboard 20 want Home's TopBar Add. Which gets it?** Add Idea.
   **(call)** §3.1 allows two icon actions in a TopBar, and Settings is one of Home's (§3.1,
   Reach). Storyboard 14 gave the other to New Workspace, on the first-screen rule (ADR 0048);
   Storyboard 20, drawn alongside it, gave it to Add Idea. Principle 4 settles it: capture comes
   up several times a day, a Workspace once per project, mostly at a desk. So the TopBar's Add on
   Home is **Add Idea**, and New Workspace is an outline Button under the cards, as Storyboard 1
   draws it and §3.8 already says ("a create action sits under its list"). The cost is the one
   Storyboard 14 named: from about four Workspaces it sits below a phone's first screen, so
   the rare job takes a scroll on a phone, and on a desk the two columns of cards keep it in view
   far longer. Storyboard 14's step 1 changes to say so. #260 builds the move and its comment says
   so; until then `+ Workspace` stays where it is, and Add Idea sits after Settings, so the two
   pluses aren't side by side.
5. **The Session page has no More yet (#263). Does Add Idea… wait for it?** No. **(call)** This
   ticket builds More in the Session page's TopBar, where Storyboard 2 designs it (a ghost icon
   Button, `Ellipsis`, a DropdownMenu with 44 px rows on a phone), with **Add Idea…** as its first
   row; #263 adds Recover…, the separator and Close Session to the same menu. A menu of one row
   for now is the designed control on its way to its designed set (§2: a set that can grow), not
   a picker of one. A Workspace Session (Skills setup) offers it too, on its Workspace.
6. **What happens to typed words when the Owner switches the Workspace Select?** They go with
   the Select. **(call)** The words are the Owner's thought, not the Workspace's: switching moves
   them to the newly picked Workspace's draft, after any draft that Workspace already had, so
   nothing typed is lost (principle 8). With an empty field, switching shows the picked
   Workspace's draft, as its board's field would.
7. **What does the list under the field show?** The Ideas added in this opening of the Dialog,
   newest first, five at most, each as its chip (as it looks in the Idea queue, `shadow-resting`)
   with its Workspace's name beside it; above them one line, `Added to alpha's Idea queue`, for the
   latest add, read out as a status. A chip opens its Idea's sheet over its board, in the Dialog's
   place in history, so Back from the sheet goes where the Owner came from. **(call)** The
   Workspace beside each chip, since adds can go to more than one.
8. **Past about ten Workspaces, a Combobox?** Not now. **(call)** The repo has no Combobox, and
   shadcn's needs a new dependency, which agents don't install under the current working rule; a
   Select still works past ten. The Storyboard's branch says so, and it is the same wait as the
   bottom Drawer's (#173's grill, question 12).
9. **A key to open it on a wide screen?** Joins #186's list, as Storyboard 20 says; built there.
   **(call)** #186 gets a comment.
10. **Does this need an ADR or a glossary word?** No. It is cheap to undo, so it fails the "hard
    to reverse" test, and it adds no thing to the model: an Idea is added to a Workspace's Idea
    queue, as before. The words are the glossary's.

**UX:** Storyboard 20 moves from "not built" step by step, its walk at its budget (2 taps from
Home, 3 from a Session page, 1 from the bookmark). **Docs:** the guide's Capture page, design
language §3.1 (the `/capture` address), Storyboards 14 and 20 and the index, this record, and a
retro per PR.

## Tickets

Three, each test-first with Storyboard 20's walk:

1. Capture from Home: the TopBar's Add Idea, the Dialog, the likely Workspace, the added chips,
   offline, failure and loading.
2. `/capture` opens the capture over Home (blocked by 1).
3. Add Idea… in the Session page's More (blocked by 1).

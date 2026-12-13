# Grill: every place has an address, and Back undoes a step (#173)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #173, Storyboards 2, 5, 8, 11, 12, 14 and 15, design language
§2.1 and §3.1, ux principles 11 and 16, ADRs 0033, 0034, 0044 and 0048, and the code on `main`.
The calls the agent made are marked **(call)**. Triage flagged one clash to settle here first:
where Up goes from a Session (#173 against #262 and #263).

## Questions and answers

1. **Where does Up go from a Session's page?** To its Idea's sheet over its board, the Session's
   parent place: Storyboard 2's TopBar ("Up … to the Idea's sheet over its board"), §3.1 ("The
   TopBar's arrow goes up to the parent place"), and #173's own Storyboard note ("where that and
   this ticket differ, the Storyboard wins", ADR 0048). #173's acceptance line "Up from a Session
   … returns to the board" is the loser; it is reworded. #262 and #263 already say the sheet.
2. **And a Session with no Idea?** A Workspace Session (Skills setup, ADR 0031) goes up to its
   Workspace's board; a Session whose Workspace is gone goes up to Home.
3. **Does Up grow history?** Never. Where the parent is the previous entry (a Session opened from
   its Idea's sheet, or by a Move made there), Up is Back. Otherwise (a Session opened from a link,
   from Home, or from another Session's page by Carry on or a Move in the panel beside a wide
   terminal; a drop on the board itself stays on the board, #94) Up puts the sheet in place of the
   Session's entry, so the phone's Back from the sheet goes wherever the Session was opened from,
   never back into the Session. **(call)** Replace, not push: §3.1's "history doesn't grow" is the rule, and
   a replaced entry is what Storyboard 11 asks of Close Session too.
4. **How does the app know the previous entry?** **(call)** Each entry the app adds records the
   address it was opened from, and a replaced entry keeps its predecessor's. Up and a sheet's
   Close compare it with the parent's address. The marks already in use (`{from: "board"}` and
   the rest, ADR 0044) stay; this is the general case under them.
5. **Where does the phone's Back go from a Session?** Where the Owner came from, as today: the
   last step undone (§3.1). Up and Back differ only when the Session wasn't opened from its sheet.
6. **Where does closing a Session from its page land?** Where Up goes, in place of the Session's
   entry (Storyboard 11, step 3): today that is the Exited notice's Close; #263 adds More's Close
   Session on the same path. Back from there goes to the board, never to a closed Session.
7. **Does Carry on change history?** **(call)** No: it opens the new Session's page forward, as
   now (ADR 0026). Out of scope here.
8. **The Idea sheet in the panel beside a wide terminal: does it get an address?** **(call)** No.
   Its page is the Session's address, it never shows on a phone, and it is not modal; it stays the
   panel's own (the ticket 267 comment's open item, closed by this call).
9. **The view and Flow tab in the address?** Yes, as §3.1 lists: `?view=reading|terminal` on a
   Session, `?flow=` on a board. A link with `?view=` opens that view over the Device's own choice
   (ADR 0034), and switching views adds an entry, as §3.1 says of a view. Its own ticket.
10. **Workspace settings and New Workspace?** Workspace settings at `/w/:id/settings`
    (Storyboard 15, step 2); the phone's Back closes the New Workspace Dialog (Storyboard 14,
    step 2). Their own ticket, as Configure's places.
11. **A Child Idea's sheet?** Opened from its parent's sheet at `/w/:id/i/:child`, the content
    crossing over in the one sheet, never stacked; Back returns to the parent's sheet, then the
    board (Storyboard 8, step 4). Its own ticket (#403). **(call)** Close from a child leaves the
    parent's sheet too, for the board, as Close from Recover does; a child's sheet loaded at its
    address goes up to the board. The content's slide inside the sheet is the same move Recover
    lacks, so both go in one ticket (#468).
12. **Swipe down to close a phone's sheet?** §2.1 asks for a bottom Drawer that swipes closed.
    The repo has no Drawer: shadcn's needs a new dependency, which agents may not install under
    the current working rule. **(call)** Its own ticket, waiting on the Owner's word on the
    dependency (ready for human); the Storyboards' "as built" rows that say swipe down are wrong
    until then.
13. **Does this need an ADR?** **(call)** No. Navigation is cheap to change, so it fails the
    "hard to reverse" test; the rule goes where it lives, design language §3.1, which now names
    each place's parent.

**UX:** Up on a Session's page lands on the Idea's sheet; nothing else on screen changes in the
first slice. **Docs:** design language §3.1 (each place's parent), the guide's pages on reaching
a Session, this record, and a retro per PR.

## The slices

#173 becomes the spec; its tickets, each a sub-issue:

1. Up from a Session goes to its Idea's sheet, and closing a Session there lands on it (Q1 to 6).
2. A Session's view and a board's Flow tab are in the address (Q9).
3. Workspace settings has an address, and Back closes New Workspace (Q10).
4. A Child Idea's sheet opens from its parent's at its own address (Q11).
5. A phone's sheet closes with a swipe down (Q12, waits on the Owner).

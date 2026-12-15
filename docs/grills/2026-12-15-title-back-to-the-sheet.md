# Grill: Close Session and Up carry the Idea's title to its sheet (#600)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #600, Storyboard 11 step 3, Storyboards 2, 4, 5 and 6 (Up),
design language §1.6 rules 5 and 10, tickets 400, 422 and 481, and the code on `main`. The calls
the agent made are marked **(call)**.

## Questions and answers

1. **Which seams are tested?** The phone, in a new `e2e/close-carries-title-phone.spec.ts`: Close
   Session from the Session page's More, and Up, each run one View Transition, Back, with
   `idea-title` named on both sides; the sheet's header is there while the page crosses and its
   Session row isn't; no frame blocks 100 ms and every motion keeps the rules. Under reduced
   motion the title isn't shared. The existing `e2e/up-from-session-phone.spec.ts` keeps ticket
   422's frame budget.
2. **What stood in the way?** Ticket 422. Drawing the board and the whole sheet in the crossover
   held a frame for 140 to 255 ms, so the sheet was drawn only once the page had crossed, and
   then slid up. With no sheet in the crossover, there was no title for the Session's to land on.
3. **Draw the whole sheet in the crossover again?** No. **(call)** Measured today by the CPU time
   of each frame (issue 481), the whole sheet costs 30 to 40 ms headless. That is under the e2e's
   100 ms, but a phone, held to 50, is slower. The sheet's header alone costs about 2 ms.
4. **So what crosses over?** The board with the sheet open on it, showing its header alone: the
   wash, the Idea's title, where it is, and its parent. The sheet doesn't slide up on its own; it
   arrives with the page. Once the page has crossed, the sections draw and rise in as on any
   opening (§3.12). The drawer's height is fixed (92 dvh), so nothing resizes when they arrive.
5. **Close only, or Up too?** Both. **(call)** Close Session lands where Up does, by the same
   `upTo`, and Storyboards 2, 4, 5 and 6 design the same thread for Up. The phone's Back from a
   Session to its sheet gets it as well, since it is the same move.
6. **How does the app know which title to carry?** On a Back from a Session's page to a sheet's
   address, the Idea is the one the TopBar names, if the sheet is that Idea's. `changePage` then
   names the TopBar's title on the old page and the sheet's title on the new. Where the new page
   is a Session's page of the same Idea, the TopBar's title stays put as before.
7. **On a wide screen?** The sheet from the right is a Radix Sheet, whose content and dim run
   their own entrance whenever they mount. Mounted with the page, they would slide and fade in
   over the page's own slide. `AppSheet` notes, as the sheet opens, whether a page change is
   running, and a sheet that opened with its page skips its entrance. A desktop spec holds it.
   The phone's Drawer, mounted open, runs no entrance of its own.
8. **Recover?** Not threaded: the Recover pane has no Idea title to land on. A sheet arriving on
   its Recover pane draws its content once the page has crossed, as before.
9. **Reduced motion?** Nothing crosses the screen, so the title fades with its page (rule 8).
10. **Docs?** Design language rule 5's sentence on arriving at a sheet's address. Storyboard 11's
    move row as built and its #600 gap closed. Storyboards 2, 4, 5 and 6's Up rows as built.

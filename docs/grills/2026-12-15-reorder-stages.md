# Grill: put Stages and Routes in order by dragging them, or by picking a place (ticket 264)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner. Every answer
below is the agent's, taken from the ticket and its comments, Storyboard 16
(`docs/storyboards/16-shape-the-pipeline.md`), the design language (§2.1, §2.3, §3.6), and the
code on `main`: `StageEditor.tsx`, `RoutesField.tsx`, `SettingsPage.tsx`, `BoardDrag.tsx`,
`SessionMore.tsx`, `HostWait.tsx`, `ui/combobox.tsx`, the store's `reorderStages` and
`reorderRoutes`, and `package.json`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **One PR or two?** **(call)** Two. Part 1 is the taps: the editor's Place becomes a
   Combobox, and each Route row's three icon buttons become one More. Part 2 is the drags: a
   handle on each Stage row in Settings and on each Route row, with the keyboard on it. Part 1
   stands alone, since it replaces Move up and Move down. Part 2 carries the risk. Only
   `@dnd-kit/core` is installed, not `@dnd-kit/sortable`, and this task installs nothing, so the
   list's slot that opens is built on the core, as the board's drag is. Part 2 closes the ticket.
2. **What are the places called?** Places are counted as if the Stage were already out of the
   list. The first is **First**, the last is **Last**, and each one between is **After** the
   Stage it would follow: "After Wayfind". With the Stage taken out, a place is named by a
   neighbour that stays put, so no name changes as the Stage moves.
3. **Why "Last" and not "After Retro"?** Both the ticket and the Storyboard name it "Last". The
   filter matches each place's neighbour too, so typing "Retro" still finds Last.
4. **What does the Combobox show, and what does picking the current place do?** It shows the
   Stage's place now, by the same name. Picking that place again does nothing, as Move to does.
   Any other pick is the save, with no Button beside it (§2.3, "a pick that acts").
5. **A Combobox, or a Select?** A Combobox. There are 14 places by default and they grow with
   the Stages, past about ten (§2.3, Storyboard 16 step 3).
6. **Where does a failed move say why?** At the Combobox's trigger, as it did at the Button
   used. While the Host can't be reached, the trigger is off and says so
   (`HostComboboxTrigger`).
7. **Does the header's "Stage 4 of 14" stay?** Yes. It is the editor's one line on where the
   Stage is, and it changes as the move lands.
8. **A Route row's actions?** **(call)** One More, a ghost icon `DropdownMenu`, holding Move up,
   Move down and then, under a separator, Remove Route in danger text (§2.1: three actions on
   one thing; SessionMore's shape). The first Route's Move up and the last Route's Move down are
   off, not hidden, as the Buttons were, so the menu's shape stays the same.
9. **Does Remove Route ask first?** No. The Storyboard settles it: a Route is a name and a
   target, made again in one step, so Remove Route acts at once and its row fades out (#183,
   principle 9). Remove Stage asks, as now.
10. **Where does a failed Route action say why?** At that row's More, as Close Session does.
11. **While the Host can't be reached?** **(call)** The three items are off. The Routes legend
    already says "Waits for the Host" for its rows (`WaitingAtLabel`), and the items are
    described by that line. More itself stays on, so the Owner can still look.
12. **Each More's name?** "More for Route <its label>", so a screen reader and a test can tell
    one row's More from another's. Its label is its name or, without one, the words it reads as: "Move to Spec", or
    "Finish" for one to Done (the button names the Route as `unnamedRouteLabel` does).
13. **Does the target stay a Select?** In this ticket, yes. Making it a Combobox, and making the
    editor lead with its Prompt, is #360, next in the roadmap.
14. **The drag (part 2): lift, slot and drop?** As the board does. A mouse picks it up after 6
    px; a touch after a 300 ms hold. The row rides at `shadow-dragged`, a slot opens where it
    will land, and the drop glides in (§3.6, #192). On the handle, Space picks it up, the arrows
    move it a place, Space or Enter drops it, and Escape puts it back.
15. **Docs?** `docs/guide/configure.md` says how. Storyboard 16's step 3 "as built" changes
    with part 1, and step 2's with part 2. The docs screenshot of the editor shows its top, which
    neither part changes, so it isn't made again.
16. **An ADR?** **(call)** No. This follows the design language as it stands.

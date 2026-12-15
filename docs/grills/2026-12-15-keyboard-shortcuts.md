# Grill: keyboard shortcuts on a wide screen (ticket 186)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner. Every answer
below is the agent's. The sources are:

- the ticket;
- Storyboards 3 and 20 (their Waiting and Wide screen branches);
- principle 23 and the design language (§1.4 and §3.6, "Keyboard on a fine pointer");
- the code on `main`: `TopBar.tsx`, `TerminalPage.tsx` (its `ViewSwitch`), `CaptureDialog.tsx`,
  `HomePage.tsx`, `SessionMore.tsx`, `attention.ts` (`needsYouRows`, `answerPlace`),
  `BoardDrag.tsx` (its keyboard codes), `terminalConnection.ts`, `hooks.ts` and
  `SettingsPage.tsx`.

The calls the agent made are marked **(call)**.

## Questions and answers

1. **Which jobs get a key?** The four the ticket and the Storyboards name, each a frequent job
   with a visible control:
   - going up, the TopBar's Up;
   - opening the next thing that needs the Owner, Home's Needs you list;
   - switching a Session's Reading and Terminal views, the view switch;
   - capturing an Idea, Home's Add and the Session page's More (Storyboard 20).

   Opening a chip's sheet is already Enter on a focused chip. The board's keyboard drag picks a
   chip up with Space so that Enter still opens it (`BoardDrag.tsx`). That key is listed with the
   others rather than given a second one.
2. **Which keys?** **(call)** Single letters, as the expert's mail and code-review tools use:
   - **U** for Up;
   - **N** for the next thing that needs you;
   - **V** to switch the view;
   - **C** to capture an Idea.

   A letter needs no chord on any keyboard. A held Ctrl, Cmd or Alt means the browser's or the
   system's shortcut, so a key with one of those is never taken.
3. **Where are they live?** On a fine pointer only (design language §1.4 and §3.6). A coarse
   pointer is a phone or a tablet's touch, where there is no keyboard to speak of. A wide screen
   with a fine pointer is the desk.
4. **When are they never live?** Typing must never trigger one, as the ticket says. The keys are
   off while focus is in any of these:
   - a field: an input, a textarea, a select, or anything contenteditable;
   - the terminal. xterm takes keys through its own hidden textarea, so the field rule covers
     it, and the check also looks for `.xterm` as a guard.

   They are also off while a dialog, a sheet or a menu is open. Escape is that layer's own way
   out, and a key must never act on the page behind it.
5. **What does N open, and from where?** The first row of Home's Needs you list
   (`needsYouRows`): Waiting first, then an Idea's Session that ended by itself, then Bells. It
   opens that row's Answer place (`answerPlace`), which on a wide screen is the Device's own view.
   On a Session's page it opens the row after this Session, going round to the first, so N walks
   the list. With nothing needing the Owner, N does nothing.
6. **What does U do where there is no Up?** Home has no Up, so U does nothing there. Elsewhere it
   presses the TopBar's Up, so the key goes exactly where the arrow goes, by the same history
   (design language 3.1).
7. **What does V do?** On a Session's page it switches to the other view, as the view switch
   does. That includes carrying a Compose draft into the terminal, since it is the same change.
   On any other page it does nothing.
8. **What does C do?** It opens the capture where the page offers it: Home, and a Session's page.
   On a Session's page the capture picks that Session's Workspace. Elsewhere it does nothing.
   The board has its own Idea queue field and isn't "anywhere" in Storyboard 20.
9. **Where are they listed?** **(call)** In Settings, on the k-factory tab, under a section
   "Keyboard", after Appearance. It is a list of each key and what it does, plus Enter on a
   chip. It shows on a fine pointer only, where the keys work. Each control a key presses also
   carries `aria-keyshortcuts`, so a screen reader can find the key from the control.
10. **One listener or many?** One `keydown` listener on the window per key, added by the page
    that owns the control (`useShortcut`). Only the page that offers a job answers its key, and
    the rules of questions 3 and 4 live in one pure function, which a unit test covers.
11. **An ADR?** No. The design language already decides that there are shortcuts, listed in
    Settings, with a visible control each (§3.6). The keys themselves are listed in §3.6 and the
    guide.
12. **How is it tested?**
    - **Desktop e2e:** N on Home opens the Waiting Session. U, V and C do their jobs. Typing N
      or U into a field or into the terminal triggers nothing, and the terminal gets the letter.
      Settings lists the keys.
    - **Phone e2e:** the keys do nothing, and Settings doesn't list them.
    - **Unit tests:** which key means which job, with a modifier, or while typing; and which row
      N opens.

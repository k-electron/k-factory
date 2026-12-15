# Retro: ticket 186, keyboard shortcuts on a wide screen (this PR)

**Went well**

- Each key presses its page's own visible control, or does what the control does. U is the
  TopBar's Up, V is the view switch, C is Home's Add or the Session's More row, and N is Home's
  Needs you list. Each control names its key in `aria-keyshortcuts`. There is no second path
  to keep in step.
- The rules sit in one pure function (`shortcutOf`) and one small hook (`useShortcut`). Keys
  work on a fine pointer only. They are never taken from a field or the terminal, never while a
  dialog, sheet or menu is open, and never with a modifier held. Unit tests cover the function
  and which row N opens, so the e2e only proves the wiring.
- The terminal test types the letters into Claude Code's stand-in and finds them on its screen,
  so "never while typing in the terminal" is checked end to end.

**Went badly**

- The Red's view check looked for a `group`. Radix's single ToggleGroup is a `radiogroup` of
  radios. The test was fixed in the Green.
- A server restart mid-run cut a full desktop run short; it was run again.
- CI caught what my phone run missed: on a phone, where the Keyboard section isn't drawn, the
  sections under it rose a step late (0, 80, 120, 160 ms). Settings now counts the steps only
  over what it draws. I had run the shortcut specs on the phone, not Settings' flair spec.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards:
  - The hook keeps the latest handler in a ref, so its listener isn't re-added on every render.
  - `KeyboardSection` reuses `SettingsSection` and lists from `SHORTCUTS`, the same table the
    tests read.
  - No new dependency.
- Spec:
  - "the key for the next thing that needs the Owner opens a Waiting Session" is the desktop
    e2e.
  - "Typing in the terminal or a field never triggers a shortcut" is covered by the terminal
    test and the capture field.
  - "Listed in Settings" is the Keyboard section.
  - The keys for going up, switching views and opening a chip's sheet are there; Enter on a
    chip was already the key for opening its sheet.

**Findings that affect real use:** none filed.

**Did the UX drift?** Storyboards 1, 3 and 20 name the keys in their Wide screen and Waiting
branches; Storyboard 1's as built now has N.

**Did the docs drift?** The guide's Configure lists the keys under Settings' Keyboard, and
Answer points to N and V. The design language's §3.6 names them.

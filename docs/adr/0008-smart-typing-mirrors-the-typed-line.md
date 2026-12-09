# 8. Smart typing mirrors the typed line in the terminal's hidden field

On an iPhone the on-screen keyboard's typing aids (autocorrect, suggestions, swipe typing, double-space for a full stop, a held ⌫) only work on text it can see in the focused field. xterm.js types through a hidden field that it keeps empty and marks as not for correction, so none of them work, and grilling is long prose typed on a phone. With Smart typing on, k-factory leaves the text the Owner has typed in that hidden field. Whenever the keyboard changes it, k-factory sends the Session the difference as Backspaces (DEL) followed by the new text. Claude Code still gets only ordinary keystrokes, so its `/` menu keeps working. No space on screen is used. This is k-bench's ADR 0006, which the Owner hit as a user (k-bench #92, #97), ported (#48).

The field is cleared after every key that isn't text: Enter, Tab, Esc, arrows, Ctrl and the extra keys. It starts each time with invisible filler before the caret, because iOS never repeats a held Backspace in an empty field. Deleting the filler sends Backspaces, so a held ⌫ keeps deleting text that was there before.

## Considered Options

- **A visible compose box above the keyboard.** The most reliable way to get the keyboard's features, but it costs height on a phone and breaks Claude Code's `/` menu, which reacts to each keystroke.
- **Rebuilding the field from the screen** after every bit of output. It would give the keyboard real context, but it rewrites the field while the Owner types over a slow connection, and WebKit doesn't refresh the keyboard's idea of the text when a page changes it, except when the page empties it.

## Consequences

- The keyboard produces characters a terminal mustn't get: curly quotes, long dashes, `…` and the no-break space WebKit puts at the end of a field. They become plain ASCII before sending.
- iOS sends Enter before it applies a pending autocorrection, so Enter goes to the Session when the field reports the line break, after the correction. Shift+Enter is caught before the field sees it and sends a line feed, Claude Code's new line, on every Device.
- Spacebar-drag caret moves aren't followed: the caret goes back to the end. An edit away from the end is still sent correctly, by deleting back to it and retyping.
- Every Session is Claude Code (PRINCIPLES.md 8), so Smart typing is on by default, with autocorrect and sentence capitals. A per-Session switch at the end of the extra keys turns it off, and off behaves exactly as xterm.js does. The choice is kept on the Device, not the Host.
- It is offered only on an iPhone. Playwright checks the logic in Chromium with an iPhone user agent; what only WebKit's keyboard shows (autocorrect, swipe, a held ⌫, dictation) is checked by hand on an iPhone.

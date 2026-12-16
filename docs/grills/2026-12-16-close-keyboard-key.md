# Grill: a Close keyboard key among the typing keys on a phone (#731)

16 Dec 2026. A short grill by an agent standing in for the Owner: no answer needs the Owner's
judgement. Every answer is the agent's, taken from #731, k-bench's issues #55 and #282 (the
same key in the Owner's earlier tool), `web/src/components/TerminalKeys.tsx`,
`web/src/useKeyboardUp.ts` and the design language. The calls the agent made are marked
**(call)**.

## Questions and answers

1. **Where does it go?** At the end of the typing keys, the row shown while the keyboard is up,
   after the arrows and Paste, so the keys the Owner already knows keep their places. Only there:
   with the keyboard down there is nothing to close.
2. **What does it look like?** A key like its neighbours (shadcn's Button, secondary, sharing the
   row's width, 44 px on a coarse pointer), with lucide's `KeyboardOff` and the accessible name
   "Close keyboard". **(call)** An icon alone, as the arrows and Paste in the same row are: the row
   is a keyboard's own keys, whose names are their accessible names. The design language's icon
   table gains the row "Close keyboard: `KeyboardOff`", and 1.7 now names the key rows' symbol
   keys among the icons allowed alone, which the arrows, Enter and Paste already were.
3. **What does a tap do?** It blurs the terminal: the keyboard goes down, the page grows back, and
   the extra keys and the header come back as they do when the keyboard closes any other way. It
   sends nothing to the Session. Like the other keys, the press itself takes no focus.
4. **Motion?** None of its own: the page's change when the keyboard closes is the browser's and
   the keyboard-up layout's, as today.
5. **Docs?** The guide's sentence on the keyboard-up row, Storyboard 3's terminal step, and the
   icon table. **(call)** #731 names Storyboard 2's keyboard-up row, but Storyboard 2 has no
   terminal step; the keyboard-up row is Storyboard 3's, step 3, so both its columns gain the key.
   The rule change to 1.7 is ADR 0066.

## The Owner's side

The work serves Intent 3, Answer a Waiting Session: an action beside step 3, the terminal with
Claude Code's dialog, recorded in Storyboard 3.

- **Job:** put the keyboard away to read what Claude Code answered, without leaving the terminal.
- **Frequency:** every time the Owner types into the terminal on a phone.
- **Context:** a phone, one hand, the keyboard up over half the screen.
- **Cost of a mistake:** none. A second tap on the terminal brings the keyboard back.
- **The set:** one key. It does not grow.

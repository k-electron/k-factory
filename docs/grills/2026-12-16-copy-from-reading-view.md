# Grill: copy a reply, a message or a code block from the Reading view in one tap (#681)

16 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: no answer
needs the Owner's judgement. Every answer is the agent's, taken from #681, k-bench's issues #303,
#307 and #314 (the same feature, added after the Owner asked for it on a phone), and
`web/src/components/TranscriptItem.tsx`, `Markdown.tsx` and `markdown.ts` on `main`. The calls the
agent made are marked **(call)**.

## Questions and answers

1. **What gets a Copy?** Each of the Owner's messages and each of Claude's replies, and each code
   block in them. **(call)** Code shown inside a fold (a tool's command, its result) gets one too:
   it is the same code block, and a command is what the Owner most often wants to run elsewhere.
   Thinking and unrecognised entries don't.
2. **What is copied?** A message or reply's text as Claude Code wrote it, Markdown and all, as
   k-bench does. A code block's code, without its fence or its last line break.
3. **Which code blocks?** **(call)** Those at the top level of a message or reply. The text is
   split at its top-level fences, each rendered as before, so a code block keeps its look. A fence
   inside a list item stays in its list, without a Copy: rare, and splitting there would break the
   list.
4. **What does it look like?** A ghost icon Button (shadcn's Button, `Copy` from lucide), always
   shown, since a phone has no hover: under a message on its right, under a reply on its left, and
   in a code block's top right corner. 44 px on a coarse pointer, as every touch target.
5. **What does a tap say?** The icon turns to a tick and the word Copied shows beside it for a
   moment, then both go back. The word sits outside the flow, so nothing moves. If the clipboard
   refuses, the word is Couldn't copy, in the danger colour, for the same moment.
6. **Where is the clipboard written?** Inside the tap's own handler, as WebKit requires. k-factory
   is served over HTTPS on the tailnet, so the clipboard is there.
7. **Docs?** One sentence in the guide's Reading view section.

## Changed in review

The Standards review held answers 4 and 5 against the design language, and they gave way to it:

- **A word, not an icon alone (1.7).** The Button says Copy with its `Copy` icon, and Copied
  with a tick for a moment after a tap, the two words faded in place in one cell, so its width
  holds and nothing moves (1.6). 36 px tall on a fine pointer, 44 px on a coarse one (1.4).
- **Under the code block, not in its corner.** A worded Button in the corner would cover the
  first line's end, so a code block's Copy sits under it on the right, as a message's does.
- **A refusal is a Callout (3.10),** "Couldn't copy: the browser didn't allow it.", on the
  Button, until a tap works or the Owner dismisses it, not a word that clears itself.

- **Beside the Owner's message, after the iPhone run.** Under every message and reply, the
  44 px rows made each turn about 88 px taller, and WebKit on an iPhone 14 (a 494 px Reading
  view) no longer fit what two tests need in sight. The Owner's bubble is at most 85% wide, so
  its Copy sits beside it at its foot, at no extra height; a reply is full width, so its Copy
  stays under it.

The Spec review found two more, fixed: an unrecognised entry no longer gets a Copy (answer 1),
and a link by name (`[the docs]`) still finds its definition in another piece of the text, so
each piece renders as before (answer 3). Every code block in a tool's fold gets one, its input
and an edit's before and after included: the same block, the same reason as answer 1.

## The Owner's side

The work serves Intent 2, Watch a Session: an action beside step 3, the Reading view, recorded in
Storyboard 2.

- **Job:** take what Claude wrote, or a command or code it showed, somewhere else: a message, a
  note, the terminal.
- **Frequency:** a few times a day.
- **Context:** a phone, one hand, reading a long reply or scrolling back through one.
- **Cost of a mistake:** none. A copy only fills the clipboard, and a second tap copies again.
- **The set:** one action, Copy, on each message, reply and code block. It does not grow.

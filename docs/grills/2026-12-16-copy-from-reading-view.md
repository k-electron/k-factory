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

## The Owner's side

The work serves Intent 2, Watch a Session: an action beside step 3, the Reading view, recorded in
Storyboard 2.

- **Job:** take what Claude wrote, or a command or code it showed, somewhere else: a message, a
  note, the terminal.
- **Frequency:** a few times a day.
- **Context:** a phone, one hand, reading a long reply or scrolling back through one.
- **Cost of a mistake:** none. A copy only fills the clipboard, and a second tap copies again.
- **The set:** one action, Copy, on each message, reply and code block. It does not grow.

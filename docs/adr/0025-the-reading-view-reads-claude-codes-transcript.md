# 25. The Reading view reads Claude Code's Transcript, beside the same Session

The Owner asked for a way to read a Session as a page, with the TUI one tap away for the same Session (#130, #140). Research chose k-bench's approach: read the Transcript Claude Code writes, and leave Claude Code itself as it is. This decides where the Transcript is found, and what of it reaches the page.

## Decision

- A Session's SessionStart hook reports its conversation id and Transcript path into the Session's tmux pane options, on every launch, resume, `/clear`, `/resume` and compaction. So the Reading view always reads the conversation Claude Code is on, even after the Owner changes it in the TUI.
- The server reads a path only if it is absolute and named `<conversation id>.jsonl`, with an id that looks like one. Anything else answers _restart_, as k-bench does, and the page asks the Owner to restart the Session.
- The Transcript is paged backwards from its end and turned into turns by the entry rules ported from k-bench. Entries it doesn't know, and lines that aren't JSON, are kept and shown folded as "Unrecognised entry", never dropped.
- Markdown is rendered by markdown-it with raw HTML off, then cleaned by DOMPurify. Only `http` and `https` links keep their target, and they open in a new tab.
- The Reading view and the Terminal view are two views of one Session and one Claude Code. Switching sends nothing, and the terminal keeps its connection underneath.
- The Reading view follows the conversation live (#143). While a Device reads a Session, the server watches the Transcript's folder, takes a nudge from the `Stop` and `UserPromptSubmit` hooks (a count on the tmux pane, since the file can trail the screen and a watch can miss a write), and moves with a new path from `SessionStart`. Each is announced on the changes stream, and the page asks for the turns since its latest page's start. The server never pushes turns.
- What the Owner writes in the Compose field is pasted into that same tmux pane, as typing in the Terminal view is (#144). Nothing reaches Claude Code another way.

## Considered Options

- **Scraping the tmux screen.** It's what the terminal already shows, but it loses Markdown, tool structure and anything that scrolled away.
- **Claude Code's SDK or headless mode.** A second Claude Code process would mean a second conversation, and the Owner wants the real TUI one tap away.
- **Finding the Transcript by Claude Code's projects folder layout.** This depends on how Claude Code names folders; the hook's reported path, checked by name, doesn't.

## Consequences

- A Session launched before this hook existed has no reported path, and the page asks the Owner to restart it.
- The renderer is about as large as the rest of the app, so the Reading view loads on first use.
- Carrying on, Recover and `k-factory recover` (#147) build on the same reported conversation (ADR 0026).

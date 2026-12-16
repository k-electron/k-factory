# 680: a tap on a web address in the terminal opens it

## Went well

- k-bench had met this already: its terminal asks xterm.js's link providers for the link under a finger, since xterm.js only asks them under a mouse. The same read works here, and warns in the console if xterm.js ever drops it.
- One tap hook in touch scrolling covers both kinds of link: tmux now passes `OSC 8` hyperlinks through, and a small provider finds addresses written out as text.

## Went badly

- The test's first way to find text on screen read one text node at a time. A hyperlink splits its row into spans, and xterm.js draws some spaces as no-break spaces, so "pull request" was on screen and not found.
- The first cut counted a tap only when the finger lifted too slowly to glide. A real finger rolls a few pixels as it lifts, which reads as a flick, so on an iPhone the link would often not open. Chromium hides moves that small, so only a unit test could show it.

## What review found (two passes)

- Standards: the grill named no Intent and no Storyboard changed. Now it serves Intent 2, with a branch in Storyboard 2. The terminal's links copied the Reading view's address check; both now share `web/src/links.ts`, so a loopback address opens through the Preview in both places.
- Spec: the jittery tap above, fixed with a 10 px allowance; Ctrl-click opened links on a Mac too, now Cmd-click there and Ctrl-click elsewhere. `FORCE_HYPERLINK` is set on the tmux Session, not by the launcher, and is not on the pinned Claude Code list: links still open as plain text if a program ignores it, so k-factory doesn't rely on it.

## Findings that affect real use

- Yes: a pull request link that Claude Code prints opens with one tap on the phone, and a dev server's address opens in the Preview.

## Did the UX drift?

- No. Storyboard 2's branches now include links in the Terminal view.

## Did the docs drift?

- No. The guide's Terminal view section says how links open.

## Change

- None. The branch and worktree go with the merge.

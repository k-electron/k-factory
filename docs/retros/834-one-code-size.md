# Retro: code shows at one size (ticket 834)

## What happened

Text in the code font showed at four sizes: 12 px on a Workspace's folder, a card's path and
the key chips, 14 px on a Recover file, 13.6 px for inline code in Claude's Markdown, and
whatever its line was elsewhere. The code block and the terminal were already 13 px.

## Change

Everything in `--font-mono` takes `text-code`, the Code style's 13 px; inline code takes it in
`index.css` too. A field keeps 16 px on a coarse pointer and 13 px on a fine one, as 1.2 already
said, so a phone doesn't zoom in. Two checks in `test/code-and-overlay.test.ts` hold this.
Design language 1.2 names the sizes' one rule.

## Notes

- The ticket allowed a smaller size for a dense meta line if the design language named it. None
  needed one: 13 px fits each line that had 12 px, so the rule has no exception.
- The check reads every quoted string in the web's own files that names `font-mono`, so a
  class inside `cn()` counts too.
- A Workspace's folder under the TopBar and an Idea's branch on its On GitHub row stay in Geist,
  as a subtitle and a row title; they read as names there, not as code to copy.
- UX drift: the dense lines gain 1 px; inline code in a turn loses half a pixel.
- Way through: unchanged.
- Docs drift: design language 1.2, and 21 guide pictures whose code text moved to 13 px (11 phone, then 10 desktop once
  main was merged in).
- The branch and its worktree are removed with the merge.

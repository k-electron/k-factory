# 681: copy a reply, a message or a code block from the Reading view

## Went well

- k-bench's issues 303, 307 and 314 settled what to copy (the Markdown as written, a code block's
  code alone) before any code was written.
- Splitting a text at its top-level fences kept every code block's look, and the existing Reading
  view tests caught each place the new wrapper changed what an item is.

## Went badly

- The grill chose an icon alone, a word that clears itself on failure and a corner Button, and
  all three broke the design language. Review caught them, but the grill should have read 1.4,
  1.7 and 3.10 first.
- The "moves nothing" check first compared rounded pixels, which flips at a half pixel; it now
  allows less than one pixel either way, which a moved layout would exceed by a whole line.

## What review found (two passes)

- Standards: a word beside the icon, 36 px on a fine pointer, a Callout for a refusal, a fade
  in place; CodeBlock in its own module; one key per piece; plainer names.
- Spec: an unrecognised entry had a Copy it shouldn't; links by name lost a definition kept in
  another piece. Both fixed and tested.
- The iPhone run (WebKit, iPhone 14) failed two Reading view tests: the Copy rows made turns
  too tall for a 494 px view to hold four quick turns, or an open fold's line at the end. The
  Owner's message now has its Copy beside the bubble; the follow test sends three quick turns and
  the fold test closes the Thinking fold, whose body is shortest. Checked at the iPhone's size in
  Chromium before pushing.

## Findings that affect real use

- None left open.

## Did the UX drift?

- Yes, and back: the grill's look gave way to the language in review, and the language now names
  the Copy Button and its icons.

## Did the docs drift?

- No: the guide, Storyboard 2 and the design language say what was built.

## Change

- A grill that picks a control's look reads the design language's size, icon and feedback rules
  first.

# Retro: every transition uses the four motion tokens (ticket 829)

## What happened

Raw durations and curves sat in the registry's drawer, dialog, alert dialog, sheet and item
files, and in the phone sheet's fallback slide. Most were already dead: `index.css` forces the
tokens onto those parts, so their own classes never applied. The fallback slide was live and
ran at 400 ms on the registry's curve, slower than the sheet's own close.

## Change

A test in `test/motion.test.ts` fails on a raw curve, a numbered duration class, an easing
class or a timing written into a script anywhere in `web/src` but `index.css`. The dead classes
went, the fallback slide runs at `close`, and the two fades the registry timed itself (the
drawer's handle and content) name `close`. A nested drawer's swipe follows the finger again,
from `index.css`, where the registry's own rule had been overridden. A script asking for
`hover` now gets Tailwind's curve, as CSS does at that token, rather than a guess.

## Notes

- The code review caught three things before merge: the hover fallback had become linear, the
  nested swipe had lost its zero duration, and the test let a script's own `duration: 300`
  through. All three were fixed in this PR.
- The GoToLatest glow is a shadow, not motion; ticket 835 removes it with the other shadows.
- UX drift: none. The Skeleton keeps its pulse, now named in 1.6 as the one loading motion.
- Way through: unchanged; no Storyboard step moved.
- Docs drift: design language 1.6 rule 2 now says the four tokens are the whole set and what
  the test checks. No guide picture changes, since nothing looks different at rest.
- The branch and its worktree are removed with the merge.

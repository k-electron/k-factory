# Retro: corners come from three radius steps (ticket 830)

## What happened

Corners came from five sizes. The Card and its button took Tailwind's `rounded-xl`, 12 px, which
no token names; three rows wrote `rounded-[10px]`; the phone sheet's top edge was 12 px; the
checkbox was 4 px, the resizable grip 2 px, and the code blocks wrote 6 px by hand.

## Change

A scan in `test/theme.test.ts` fails on any radius but `rounded-sm` (6 px), `rounded-md` (8 px),
`rounded-lg` (10 px) and `rounded-full`, in a class or a style sheet; `rounded-[inherit]` takes
its parent's step. Cards, rows and the sheet are 10 px, and the checkbox, the grip and the code
blocks 6 px, from `--radius`. Design language 1.5 names each step and its use.

## Notes

- Besides the Card, two corners change on screen: the Idea sheet's top edge (12 to 10 px) and
  the checkbox (4 to 6 px). The resizable grip, on a wide screen only, rounds from 2 to 6 px.
- The guide pictures didn't change: their tolerance takes a 2 px corner, so they can't prove
  "no visible change". A per-corner check isn't worth it here; the scan holds the rule.
- The review caught the new test sitting between another test's comment and its code. Moved.
- UX drift: none. Way through: unchanged. Docs drift: 1.5 updated in this PR; no picture moved.
- The branch and its worktree are removed with the merge.

# Retro: the Skeleton pulses on the app's own pulse (ticket 854)

## What happened

Ticket 829 left the Skeleton on Tailwind's stock `animate-pulse`, a keyframe and timing of its
own, beside the app's `motion-pulse`, which a Spinner pulses on under reduced motion.

## Change

`ui/skeleton.tsx` drops `animate-pulse`; `index.css` pulses `[data-slot="skeleton"]` on
`motion-pulse` in a 2 s loop. The motion scan fails on `animate-pulse` anywhere in `web/src`.

## Notes

- Net lines in `web/src`: +8 (+9, −1), the rule and its comment.
- The Skeleton keeps pulsing under reduced motion, as it did: only its opacity changes, and the
  pulse is reduced motion's own sign of loading, as the Spinner's is. The loop check, which asks
  every loop to stop there, now lets a loop on `motion-pulse` run; its own test plants one.
- UX drift: none; the pulse dims to 40% rather than 50%. Way through: unchanged. Docs drift:
  design language 1.6 rules 2 and 8 and 3.12's loop note, and ADR 0070. No picture changed.
- Done direct, with no grill, as a small and tightly defined change.
- The branch and its worktree are removed with the merge.

# Retro: Retro stays optional (ticket 892)

## What happened

Since #885, Build, Implement and Diagnose merge their own PR, so the Idea's Issue closes and
the next sync puts the Idea in Done before its Route to Retro is taken. The Owner's call: that
stays, and Retro is an optional step. The behaviour was already there; the guide never said so.

## Change

- `test/retro-optional.test.ts` holds the path: an Idea at Build whose Issue closes on GitHub is
  Done after a sync, and a Move from Done to Retro carries on Build's running Session with
  `/retro` typed in and unsent, with no second launch. It passed on its first run, so the first
  commit is a Test, not a Red.
- The guide's Finish section says a merge finishes an Idea by itself and how to run Retro from
  the Done sheet. Storyboard 9 gains a Merged branch, and its Trigger reads Retro as optional.
  The stage-prompts grill notes the follow-up as settled.

## Notes

- No code changed. ADR 0071 and the GLOSSARY list lines ending in Retro but never say an Idea
  must pass through it, so they stay.
- UX drift: none; no screen changed. Way-through drift: none; a merged Idea's Retro is the
  Done sheet's Move to: the chip, Move to, Retro. Docs drift: the guide's Finish section was the
  gap the issue named, now closed; the pictures still match.
- The branch and its worktree are removed with the merge.

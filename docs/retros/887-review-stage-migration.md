# Retro: an install's Review Stage gives way to Retro (ticket 887)

## What happened

Spec #885 replaces the default Prompts and drops the Review Stage, since Build, Implement and
Diagnose now merge their own work. A new install takes the defaults from `pipeline.ts` (#886);
this ticket brings an existing install along, beside it, sharing no file.

## Change

Migration 33 (schema 34), SQL built from frozen literals in `withoutReviewStage()`:

- Each Prompt, and the Grill, Small and Diagnose Flow descriptions, change only where still the
  shipped text. Grill's Return Prompt, policies and Launch options are untouched.
- A Review still as shipped, with a Retro to take its place: its Ideas move to Retro on their
  Flow, or the first Flow through Retro, with a Move and no Session; Routes into it point to
  Retro in their place (one from Retro goes); then the Stage goes, taking its Routes, Overrides
  and Flow stops. Sessions and opens at it stay.
- Triage gains "Ready for a human" to Grill only where its Routes are still the shipped two.

`upgrade.test.ts` holds the fixture's upgrade and three variants: Routes added into Review, an
edited Review, changed Triage Routes.

## Notes

- Two temporary tables name the shipped Review and Triage, so each step reads one condition.
- `store-app.test.ts`: the undo is a no-op (data only), and the Flow-descriptions test now
  expects today's lines, since migration 33 carries migration 23's on.
- Nothing is written to GitHub; the next sync moves a moved Idea's `stage:` label.
- Net lines in `src`: +157, most of them the frozen texts.
- The branch and its worktree are removed with the merge.

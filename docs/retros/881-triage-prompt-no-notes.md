# Retro: Triage's default Prompt leaves out the Issue's body (ticket 881)

## What happened

Decision 879 settled that an Outside Issue the Owner labels `idea` starts at Triage on the
Triage Flow (#880). Triage's default Prompt typed `{{notes}}`, which there is the Issue's body,
written by someone else, into the Owner's input, where it reads as the Owner's own message.
`/triage` reads the whole Issue itself, so the body added nothing.

## Change

The default Triage Prompt is `/triage {{issue}}` and `Idea: {{title}}`, the shape of
Implement's. `pipeline.test.ts` holds the default with no `{{notes}}`; `api.test.ts` opens a
Session at Triage and sees one unsent paste of `/triage #<n>` and the title line, nothing more.

## Notes

- An existing install's database keeps its Stages, so without more it would still type the
  body, at the very Stage where Outside Issues now land. That matters, so migration 32 sets the
  new default where Triage's Prompt is still the shipped one, as migration 2 did for Spec and
  Tickets (#21); a Prompt the Owner edited stays. `upgrade.test.ts` holds both cases from the
  schema-15 fixture, which keeps its old text since it stands for an older database.
  `store-app.test.ts` gains the migration's undo for its rewind helper.
- Net lines in `src`: +14 (the Prompt and its comment, +2; the migration, +12).
- UX drift: none. Way through: unchanged. Docs drift: none; no doc lists the default Prompt.
  No picture changed.
- Done direct, with no grill.
- The branch and its worktree are removed with the merge.

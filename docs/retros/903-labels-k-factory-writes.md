# Retro: the labels doc names the labels k-factory writes (issue 903)

## What happened

Running `/setup-matt-pocock-skills` again on this repo found its setup complete, with two gaps in
the agent docs: `docs/agents/triage-labels.md` said it lists every label in use but left out
`idea` and `stage:<slug>`, which k-factory writes on each Idea's Issue, and
`docs/agents/issue-tracker.md` was one line behind the skill's template.

## Change

- The labels doc has a section for the two labels: what each says, and what changing or removing
  it does to the Idea. `test/roadmap-docs.test.ts` takes both names from the code that writes
  them, so renaming either without the doc fails.
- The issue tracker doc's Resolve line names the map's `## Decisions so far` heading, as the
  template does.

## Notes

- **What went well:** comparing each doc with its template and the labels on GitHub found both
  gaps in one pass.
- **What went badly:** the doc's "every label in use" was checked only against the labels the
  roadmap order uses, so the ones the app writes were never missed.
- **What review caught:** the first draft said a Done Idea's Issue never has a `stage:` label
  and that removing either label moves the Idea; the code says otherwise, and the doc now does.
- **Next time:** a ticket that has k-factory write a new label adds it to the labels doc.
- Left alone: a few labels on GitHub that only closed issues carry, or none. They are in nobody's
  way.
- UX drift: none; no screen changed. Way-through drift: none. Docs drift: the two gaps above, now
  closed; the guide's pages already describe `stage:` rightly.
- The branch and its worktree are to be removed with the merge.

# Grill: new default Stage Prompts, and Build merges in place of a Review Stage

20 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner, from the
Owner's decisions on each default Stage (made with him one Stage at a time, 19 and 20 Dec),
`src/shared/pipeline.ts`, `src/server/store-migrations.ts` (the Spec and Tickets rewrite and
migration 32's Triage rewrite), `store.ts` (`insertDefaultPipeline`, `deleteStage`, `moveAlong`,
`flowFor`), `reconcile.ts` and `issue-sync.ts` (the `stage:` label), GLOSSARY (Flow, Route,
Done), ADRs 0009, 0010, 0017, 0049, 0056 and 0063, the guide, the README, the Storyboards, the
demos page, and every test and e2e spec that names the Review Stage. The Owner's decisions are
given; only what they leave open is grilled here. The agent's calls are marked **(call)**.

## The Owner's asks, summarized

- A default Prompt adds only what is k-factory's own (the Issue, the Flow, where a result goes)
  and never restates the steps of the skill it calls.
- He approved a new Prompt for every default Stage but Grill's Return Prompt, which stays.
- Build, Implement and Diagnose drive their work through to a merge themselves: code review,
  the PR body with `/pr`, green CI, merge. So the Review Stage goes.
- The lines become: Grill → Spec → Tickets → Build → Retro; Small: Grill → Implement → Retro;
  Wayfinder: Chart → Wayfind → Spec → Tickets → Build → Retro; Triage: Triage → Implement →
  Retro; Diagnose: Diagnose → Retro. Prototype, Research and Decide stay.
  Retro ends each line but stays optional: a merge that closes the Issue makes the Idea Done,
  and Retro runs from the Done sheet when wanted (#892).
- Routes: Build and Implement go on to Retro; Diagnose's "Fixed" goes to Retro and "Needs a
  bigger change" still goes to Grill; Triage gains "Ready for a human" to Grill, between "Ready
  for an agent" and "Won't fix". Review's "Merged" and "Changes requested" go with it.
- Session policies and Launch options stay as they are. Keep it pragmatic; don't over engineer.

## What is there today

- **Defaults** live in `pipeline.ts` (`DEFAULT_STAGES`, `DEFAULT_ROUTES`, `DEFAULT_FLOWS`) and
  are written once, for a new install, by `insertDefaultPipeline` after the last migration.
- **An existing install** gets a default changed only by a migration, which names Stages by
  name and rewrites a Prompt only where it is still the shipped text, as the Spec and Tickets
  rewrite and migration 32's Triage rewrite do. The Flows' one-line descriptions were set the
  same way, as frozen literals.
- **Nothing in the product reads a Stage by its name** but those defaults and the Build Stage of
  ticket 659. Bell, Needs you, Working and Your turn come from a Session's state; the On GitHub
  rows from the Idea's Issue and pull request; Finish and Done from any Stage.
- **A removed Stage** takes its Routes, the Routes to it, its Overrides and its place on every
  Flow with it (foreign keys). Moves and Session opens keep its id, and the app already shows a
  Session at a Stage that is gone as "A removed Stage". `deleteStage` refuses a Stage that
  holds Ideas.
- **The Issue** carries the Idea's Stage as one `stage:` label. A board change the Issue hasn't
  got is pushed on the next sync (ADRs 0012, 0014).
- **A merge that closes the Idea's Issue** makes the Idea Done on the next sync (ADRs 0013,
  0056), from whatever Stage it is at.

## Questions and answers

1. **On an existing install, what happens to the Review Stage and all that points at it?**
   **(call)** One migration, in SQL, as the earlier ones:
   - **Ideas at Review** move to Retro, the Stage after Review on every line that had it. Each
     move is recorded in the History (Review → Retro, no Route name), as the Done migration
     recorded its moves. No Session is opened: Retro continues, so the Owner's first open of it
     carries on the Build, Implement or Diagnose conversation, which is what Retro reviews. The
     Idea keeps its Flow when that Flow goes through Retro, else takes the first Flow that does,
     as a Move would.
   - **Sessions opened at Review** stay as they are, running or not. They belong to the Idea and
     show "A removed Stage", as any Session at a removed Stage does. Nothing is closed for the
     Owner.
   - **Routes into Review** are re-pointed to Retro, keeping their names and places: Build's and
     Implement's unnamed Routes, Diagnose's "Fixed", and any Route the Owner added to Review. One
     from Retro itself would point at its own Stage, so it goes with Review instead.
   - **The Review Stage** is then deleted, and with it its own Routes ("Merged", both "Changes
     requested"), its Workspace Overrides and its stop on each Flow. A line's positions keep a
     gap where it was, which ordering doesn't mind.
   - **The `stage:` label.** Nothing is written to GitHub by the migration. An Idea moved to Retro
     now differs from what the board last read of its Issue, so the next sync swaps its
     `stage:review` label for `stage:retro`, as any board change made while GitHub was out of
     reach. The repo's `stage:review` label itself is left; it is GitHub's.
2. **What does the migration leave alone?** The rule of the earlier rewrites: only the shipped
   text changes.
   - **A Prompt** is rewritten only where it is still the text `main` ships today, named by its
     Stage's name. A schema-15 install has those same texts once migration 32 has run, so there
     is one text to match per Stage. Grill's Return Prompt, every Session policy and every Launch
     option are untouched.
   - **The Review Stage** goes only when it is still the shipped one (named Review, its Prompt the
     shipped text) and a Stage named Retro exists to take its Ideas. **(call)** A Review the Owner
     edited or renamed is his: it stays with its Routes, its lines and the Routes into it. With
     no Retro, there is nowhere to send its Ideas, so it stays too. The Prompt rewrites still
     run either way.
   - **A Flow the Owner changed** loses Review only by the Stage's removal; nothing else of a
     line changes. A Flow's description is rewritten only where it is still its shipped text
     (question 5).
   - **Triage's new Route** is added only where Triage's Routes are still exactly the shipped
     two, "Ready for an agent" to Implement and "Won't fix" to Done, and a Stage named Grill
     exists. Elsewhere the Owner's Routes stay as he left them.
   - **A renamed Stage** isn't found by its old name, so its Prompt stays his.
3. **What else depends on Review, and what changes with it?**
   - **Bell, Needs you, Working, Your turn, Finish, Done, the On GitHub rows and their PR
     checks:** nothing. None reads a Stage by name.
   - **Routes that share a name:** Review's two "Changes requested" were the only default Routes
     that did. The rule that offers the one on the Idea's line stays in the code and the
     GLOSSARY, since the Owner can still make such Routes; its example changes.
   - **A merge finishes the Idea before Retro.** Build, Implement and Diagnose now merge, and a
     PR that closes the Idea's Issue makes the Idea Done on the next sync, from the Stage it is
     at. So the Route to Retro is often gone by the time the Owner looks: he takes Retro from the
     Done sheet's Move to, which opens the Issue again until Retro finishes it. The same race was
     already there when the Owner merged before taking Review's "Merged". **(call)** Out of
     scope here; flagged as a follow-up for the Owner's view.
     Settled in #892: that stays. A merged Idea shows Done, and Retro is optional, run from the
     Done sheet's Move to, which carries on the same conversation with `/retro`.
   - **The docs:** the guide (Steer's interchange line and Routes section, Review's History
     picture, Capture's Flow descriptions), the README's sheet picture, VISION's list of
     Stages, Storyboards 2, 5, 6, 15 and 16, the Design page's ScrollArea example, the
     walkthrough, and the demos page entries that show Review or its Routes.
   - **The tests:** every unit test and e2e spec that reads the default Pipeline and names
     Review, its Routes or its lines. Specs that only make up Stage names (`place`, `drag`,
     `move-to`) stay.
4. **Is an ADR needed, and the GLOSSARY?** Yes to both. Review was a designed Stage: ADR 0010
   names it an interchange, and ADR 0017 gave it its second "Changes requested". ADR 0071
   records that Build merges and Review is no longer a default Stage, amending 0010 and 0017.
   The GLOSSARY's Flow and Route examples move off Review.
5. **Three Flow descriptions name review. What do they say now?** **(call)** They drop it, and
   change only where still shipped: Grill's becomes "Most Ideas: grill, spec, tickets, build",
   Small's "Work with no tickets: grill, implement", and Diagnose's "A bug: find the cause and
   fix it". The others stay.
6. **Storyboard 6 and the guide's Routes picture showed Review's two Routes. What shows Routes
   now?** **(call)** Spec on Grill's line: its first Route, Move to Tickets, carries the
   conversation on, and "Needs more grilling" is a Route back. The History picture moves the
   same Idea to Spec. The walkthrough's built Idea takes its Route to Retro.
7. **A new install?** It gets the new defaults from `pipeline.ts`, as now; the migration finds
   nothing to change in its empty tables.
8. **Pictures and the demos page?** The text changes in the same PR as the defaults (ADR 0049).
   The pictures, walkthrough videos and demos are retaken in one pass once the defaults have
   merged, as the build already does its picture pass.

## Plan

- **Ticket A (grill):** the new defaults for a new install, with every test, e2e spec and doc
  text that reads them. Files: `pipeline.ts` and its tests; specs seeding at Review.
- **Ticket B (grill, beside A):** the migration for an existing install. Files:
  `store-migrations.ts`, `test/upgrade.test.ts`. Its texts are frozen literals, so it shares
  no file with A.
- **Ticket C (direct):** retake the pictures and walkthroughs, and the demos page entries.
  Blocked by A.
- **ADR:** 0071, with amendment lines on 0010 and 0017. **GLOSSARY:** Flow and Route.

Flagged: nothing monumental. Every call is a two-way door. The one finding for the Owner's
view is question 3's: a merge finishes the Idea before its Route to Retro is taken.

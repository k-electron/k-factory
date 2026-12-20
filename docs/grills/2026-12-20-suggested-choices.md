# Grill: the AI-DLC's choices read as suggestions, and its forks show their drivers

20 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner, from his
asks below, `src/shared/pipeline.ts` (Stages, Routes, Flows), GLOSSARY (Route, Flow, Done),
ADRs 0009, 0010, 0017, 0047 and 0071, `docs/design-language.md` (§2, §2.3, the worked
example), `docs/ux-principles.md` (12, 22, 25, 27), Storyboards 6, 7, 8 and 16, the Idea
sheet's Moves (`IdeaMoves`, `MoveTo`, `FlowPicker`, `TicketsAndChildren`, `RoutesField`,
`web/src/move.ts`, `web/src/place.ts`), the `routes` and `flows` tables, the installed skills
(`ask-matt`, `grill-with-docs`, `to-spec`, `to-tickets`, `implement`, `implement-spec`,
`wayfinder`, `prototype`, `research`, `triage`, `diagnosing-bugs`, `retro`), the Owner's Stage
Prompt decisions of 19 and 20 Dec, and the two changes in flight: Research gains "Answered" back
to Grill (#893), and Retro is optional, a merged Idea going to Done by itself (#892). The
agent's calls are marked **(call)**.

## The Owner's asks, summarized

- The choices at each step (an Idea's Routes, the Flow picker, Move to) read as suggestions,
  each with a one-line reason from Matt Pocock's own guidance, so the next step is gently
  recommended rather than only listed.
- k-factory takes a stance: the Owner should follow Matt's process. Where the process calls for
  one step, recommend it, with its reason. Moving anywhere stays possible (ADR 0009).
- Where the process truly forks, don't pick. Show each option with the driver that decides it,
  so the Owner chooses without having to remember the framework.
- Every reason and every driver is very short: one line that fits on a phone.
- Retro stays optional. Keep it pragmatic; don't over engineer.

## What is there today

- **A Route** is `{ id, name, toStageId }`, kept in order on its Stage (ADR 0009). An unnamed
  Route reads as its target ("Move to Spec").
- **The Idea sheet** shows the first Route as the sheet's one default Button (unless a row
  above holds the default: a Session that works or Waits, Start Session), one more Route as an
  outline Button, and the rest at the head of **Move to** (`ROUTE_BUTTONS = 2`, Storyboard 6).
  Under a Route's Button sits one quiet line when the Move carries on a running Session, with
  its context fill and Compact first.
- **Move to** is a Combobox of the remaining Routes, the Idea's Flow's Stops, the other Stages,
  the Idea queue and Done; each item's quiet line says what picking it does.
- **The Flow picker** (Idea queue) is a Combobox of the Flows, opening on Grill, each row with
  the Flow's one line on when to pick it (`Flow.description`, edited in Settings), and one
  default Button, `Start {Flow}`. The trigger shows only the picked Flow's dot and name. Add
  decision picks from the same rows in a Select.
- **A Ticket row** offers **Build** (ticket 659): one Ticket in a fresh Session at the Build
  Stage, beside the Tickets Stage's Route to Build, which runs the whole spec.
- So the sheet already _defaults_ the first Route, but never says why, and at Grill it defaults
  Spec over three equal alternatives, which is a pick Matt's process doesn't make.

## Where Matt's process recommends, and where it forks

From `ask-matt` and each skill. **Suggested** means the process calls for that one step next;
**Fork** means it branches on a question about the work, and only the Owner can answer it.

| Stage      | Choice point                            | Kind                                                     |
| ---------- | --------------------------------------- | -------------------------------------------------------- |
| Grill      | Spec, Small, Prototype or Chart         | Fork (ask-matt's two branches after grilling)            |
| Chart      | Wayfind, or no fog: grill it            | Suggested: Wayfind                                       |
| Wayfind    | Way is clear (Spec) or turned out small | Fork (wayfinder's hand-off)                              |
| Prototype  | Answered                                | Suggested: back to Grill                                 |
| Research   | Answered (Grill, #893), or Done         | Suggested: back to Grill ("feeds the thinking")          |
| Decide     | Decided                                 | Suggested                                                |
| Spec       | Tickets, or needs more grilling         | Suggested: Tickets                                       |
| Tickets    | Run the whole spec, or build one Ticket | Fork (ask-matt's "one of two ways"), across two controls |
| Build      | Retro                                   | Neither: Retro is optional (#892)                        |
| Implement  | Retro                                   | Neither: Retro is optional                               |
| Retro      | Finish                                  | Suggested                                                |
| Triage     | Agent, human or won't fix               | Fork (triage's outcomes)                                 |
| Diagnose   | Fixed, or needs a bigger change         | Fork                                                     |
| Idea queue | Which Flow to start on                  | Fork with a default: Grill opens first ("start here")    |

## Questions and answers

1. **Is "suggested" a property of the Stage or of a Route?** **(call)** Of a Route: a Route can
   be **suggested**, at most one per Stage. A Stage-wide "forks" switch can't say Build's lone
   Route to Retro is optional, not recommended, and a per-Route mark keeps the suggestion with
   the step it names. The sheet's layout follows from the marks, with no second setting:
   - **A Stage with a suggested Route** recommends it.
   - **A Stage with two or more Routes and none suggested** is a **Fork**.
   - **A Stage with one Route, not suggested** (Build, Implement, Tickets) shows it as today.
2. **Where does a reason or driver live?** **(call)** On the Route, as one new text field,
   `reason`, empty by default. One field serves both: at a suggested Route it is the reason Matt's
   process calls for the step; at a Fork it is the driver that decides the option. The defaults
   live in `pipeline.ts`'s `DEFAULT_ROUTES` (`reason`, and `suggested` on the one Route that has
   it), written once for a new install, as today. A Flow's driver is its existing `description`,
   rewritten (question 9): no new field.
3. **An existing install?** **(call)** One migration, the rule of ADR 0071: it adds `reason`
   (empty) and `suggested` (off) to `routes`, then fills both only on a Route still as shipped,
   matched by its Stage's name, its own name and its target's name, and rewrites a Flow's
   description only where it is still its shipped text. A Route or Flow the Owner changed keeps
   his words. A new install's empty tables give it nothing to change.
4. **Can the Owner edit them?** Yes, in Settings, as every part of a Route already is (ADR 0044):
   - each Route in a Stage's Routes gets a **Reason** Input under its name, one line, saved on its
     own as the name is (placeholder "When to take it, in one line");
   - the Route's More menu gains **Suggest this Route**, or **Stop suggesting** on the one that is.
     Suggesting one takes the mark off the Stage's other Route in the same save, so the store
     never holds two.
   - A Flow's description is already edited in Settings; its label becomes "When to pick it".
5. **How does a suggestion show on a phone?** **(call)** As today's default Button, with the
   reason in the quiet line under it:
   - the suggested Route comes first, whatever its place in the list, as the sheet's default
     Button (outline when a row above holds the default, as now), and under it
     "Suggested: Cut it into tracer-bullet tickets.", text-xs, muted, joined to the Button by
     `aria-describedby`;
   - the one more Route shown is outline, with its own reason under it ("If the spec left
     questions open"); the rest go to Move to, as now (`ROUTE_BUTTONS` stays 2);
   - the reason line sits above the existing "Continues the running Session" line, so a Button
     carries at most two quiet lines;
   - no Badge and no colour: the word "Suggested" says it, and decoration never marks (ADR 0046).
6. **How does a Fork show on a phone?** **(call)** A **RadioGroup** of the options, then one
   Button. The design language's row for "two to five options, each needing a line" is a
   RadioGroup, and "one verb, one Button" rules out a Button per option once there are more than
   three (Grill has four); a Combobox would hide the drivers, which are the point.
   - Legend "Pick the next step", visible. Each option is shadcn's choice card (Field and
     RadioGroupItem inside a FieldLabel): the Route's words as its title ("Small: build it now
     → Implement"), its driver under it as the FieldDescription. 44 px targets.
   - **None is picked when the sheet opens**: k-factory doesn't pick at a fork.
   - One Button under the group, the sheet's default when no row above holds it: disabled and
     reading "Pick a way" until an option is picked, then reading that Route's words. Its words
     cross-fade as Start {Flow}'s do when the Flow pick changes (principle 27). The "Continues
     the running Session" line and Compact first show under it, for the picked Route.
   - Up to five options show; a sixth and on go to Move to's Routes group, with their drivers.
     The defaults top out at four (Grill). Busy and failed show on the one Button (§3.4, ADR 0032).
   - Checked against the first screen at 390 × 844: four cards of two lines (about 56 px each)
     and the Button take about 290 px, the same room as today's two Buttons and their notes plus
     two more Routes; the Moves stay in the first screen, Title and Notes below them, as under
     Progress. The ticket's e2e checks it.
7. **How do Move to and the Flow picker read?**
   - **Move to:** a Route item's quiet line starts with its reason; the suggested Route's starts
     "Suggested:". Stage items, the Idea queue and Done keep today's lines; they are places, not
     steps of the process. **(call)** Nothing else in Move to is marked: it is the "anywhere"
     list, and the sheet above it already carries the stance.
   - **The Flow picker:** each row's line is the Flow's driver (question 9). It still opens on
     Grill, whose driver says "Most Ideas start here", Matt's "start here". **(call)** The picked
     Flow's driver also shows under the trigger as a FieldDescription, so the Owner reads why
     before tapping Start without opening the list. Add decision's Select gets the same rows.
8. **The Owner's own Routes and Stages, with no reason?** A Route with no reason shows no line,
   as today. **(call)** A Stage of his own with two or more Routes and none suggested shows as a
   Fork, with the Routes' names alone: k-factory recommends only what someone marked, and his
   one tap back is **Suggest this Route** in Settings. Flagged for his view: it makes such a
   Stage's next step two taps instead of one. Not monumental: no install has a Stage of his own
   yet, and it is one setting.
9. **What do the reasons and drivers say?** One line each, at most 44 characters, so
   "Suggested: " and the line fit 390 px at text-xs; a unit test holds the defaults to it. From
   the skills:

   | Stage     | Route                           | Kind      | Reason or driver                            |
   | --------- | ------------------------------- | --------- | ------------------------------------------- |
   | Grill     | → Spec                          | Fork      | Too big for one context window: spec it     |
   | Grill     | Needs a prototype → Prototype   | Fork      | A question only running code can answer     |
   | Grill     | Too big: chart a map → Chart    | Fork      | Way unclear across sessions: chart a map    |
   | Grill     | Small: build it now → Implement | Fork      | Fits one context window: build it here      |
   | Chart     | → Wayfind                       | Suggested | Resolve the map's decisions one at a time   |
   | Chart     | No fog: grill it → Grill        |           | The way is already clear: grill it instead  |
   | Wayfind   | Way is clear → Spec             | Fork      | Map clear: fold its decisions into a spec   |
   | Wayfind   | Turned out small → Implement    | Fork      | Genuinely small: build it without a spec    |
   | Prototype | Answered → Grill                | Suggested | Take the verdict back into the grill        |
   | Research  | Answered → Grill (#893)         | Suggested | Findings feed the grill, not replace it     |
   | Research  | → Done                          |           | Only an answer was needed, nothing to build |
   | Decide    | Decided → Done                  | Suggested | The map shows it; take the next ticket      |
   | Spec      | → Tickets                       | Suggested | Cut it into tracer-bullet tickets           |
   | Spec      | Needs more grilling → Grill     |           | If the spec left questions open             |
   | Tickets   | → Build                         | Fork      | Orchestrate: build every ticket in one run  |
   | Build     | → Retro                         |           | Optional: look back once it has merged      |
   | Implement | → Retro                         |           | Optional: look back once it has merged      |
   | Retro     | → Done                          | Suggested | Finish once you've acted on its findings    |
   | Triage    | Ready for an agent → Implement  | Fork      | Fully specified: an agent can build it      |
   | Triage    | Ready for a human → Grill       | Fork      | Needs judgement or a design call first      |
   | Triage    | Won't fix → Done                | Fork      | Done already, out of scope or not worth it  |
   | Diagnose  | Fixed → Retro                   | Fork      | Fixed: ask what would have prevented it     |
   | Diagnose  | Needs a bigger change → Grill   | Fork      | No good seam: the fix needs a design change |

   The Flows' drivers, replacing their descriptions where still shipped:

   | Flow      | Driver                                       |
   | --------- | -------------------------------------------- |
   | Grill     | Most Ideas start here: grill it into shape   |
   | Small     | Fits one context window: grill, then build   |
   | Wayfinder | Huge and foggy: chart the way first          |
   | Triage    | An Issue you didn't write: triage it first   |
   | Diagnose  | Something's broken: find the cause, then fix |
   | Prototype | A question only running code can answer      |
   | Research  | A question that reading sources answers      |
   | Decide    | One decision of a map, grilled on its own    |

10. **Tickets' fork runs across two controls. How does it read?** **(call)** Tickets' one Route,
    Move to Build, shows as today with its driver ("Orchestrate: build every ticket in one run").
    Where Ticket rows offer **Build**, the Tickets list gains one quiet line above its rows: "Or
    build one yourself, a fresh Session each". It is product text, not a Route's: building one
    Ticket is a product action (ticket 659), so it is not edited in Settings.
11. **Retro optional?** Build's and Implement's Route to Retro is not suggested and its reason
    says "Optional". Under #892 a merge usually puts the Idea in Done first; the Done sheet keeps
    **Move back to {Stage}** as its default, and Retro stays in Move to, unmarked. Diagnose's
    "Fixed" names Retro in its driver because `diagnosing-bugs` asks what would have prevented the
    bug; it is still one of two equal options.
12. **Does the board change?** No. The Metro line draws Routes as it does; a reason is words for
    the sheet, and a Fork is a way of showing a Stage's Routes, not a new kind of Route.
13. **Docs?** In the same PRs (ADR 0049): Storyboard 6 (the Moves: Suggested and Fork), 7 (the
    picked Flow's driver under the trigger), 8 (the Tickets line), 16 (Reason and Suggest in
    Settings); the guide's Steer and Shape pages; the design language's §2 gains a second worked
    example, "a fork", beside "starting an Idea"; GLOSSARY and ADR 0072 here. Pictures, the
    walkthroughs and the demos page are retaken in one pass once both layouts have merged.

## Plan

- **Ticket A (grill):** Reasons and the suggested Route, end to end: `reason` and `suggested` on
  Routes (schema, store, API, defaults, migration), the Flows' drivers, the suggested layout on
  the sheet, reasons in Move to, the picked Flow's driver under the trigger.
- **Ticket B (grill, after A):** a Fork shows its options with their drivers; the Tickets line.
- **Ticket C (grill, after A, beside B):** the Owner edits a Route's Reason and which Route is
  suggested in Settings.
- **Ticket D (direct, after B and C):** retake the guide pictures and walkthroughs, and update
  the demos page.
- **ADR:** 0072. **GLOSSARY:** Route, Flow; new **Suggested Route**, **Fork**, **Reason**.

Flagged: nothing monumental; every call is a two-way door. For the Owner's view: question 8, a
Stage of his own with two or more Routes and none suggested becomes a Fork, two taps instead of
one, until he marks one in Settings.

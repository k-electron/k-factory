# 71. Build merges, and Review is not a default Stage

Amends ADR 0010 and ADR 0017. The grill is
[2026-12-20-stage-prompts](../grills/2026-12-20-stage-prompts.md).

The Owner went over every default Stage Prompt. A Prompt now adds only what is k-factory's own,
such as the Issue, the Flow and where a result goes, and leaves the skill's own steps to the
skill. He also wanted the Stages that build to drive their work through to a merge with
subagents, Matt Pocock's code review and `/pr`, rather than stop for a Review Stage of his own.

## Considered Options

- **Keep Review as the Owner's look at the PR.** Dropped: Build, Implement and Diagnose now run
  the code review, write the PR body, get CI green and merge. A Review after that has nothing
  left to do.
- **Keep Review on the Stages, off every line.** Dropped: a default Stage that no Flow reaches
  only adds a row to Settings.
- **Build, Implement and Diagnose merge, and go on to Retro.** Chosen.

## Decision

- **Prompts.** Every default Stage gets the Owner's new Prompt. Grill's Return Prompt, every
  Session policy and every Launch option stay.
- **No Review Stage.** The defaults have 13 Stages. The lines are Grill: Grill → Spec → Tickets
  → Build → Retro; Small: Grill → Implement → Retro; Wayfinder: Chart → Wayfind → Spec →
  Tickets → Build → Retro; Triage: Triage → Implement → Retro; Diagnose: Diagnose → Retro.
  Prototype, Research and Decide stay.
- **Routes.** Build and Implement go on to Retro. Diagnose's "Fixed" goes to Retro. Triage gains
  "Ready for a human" to Grill, between "Ready for an agent" and "Won't fix". Review's "Merged"
  and both "Changes requested" go with it, so no default Routes share a name. ADR 0017's rule
  for Routes that share a name stays, for the Owner's own.
- **Existing installs**, by one migration that changes only what is still as shipped:
  - a Prompt is rewritten where it is still the shipped text of its Stage's name, and a Flow's
    description where it is still its shipped text;
  - the Review Stage goes only where it is still the shipped one and a Retro Stage exists: its
    Ideas move to Retro, the Move recorded and no Session opened; the Routes into it go to Retro
    instead; then the Stage goes, and with it its own Routes, Overrides and stops;
  - Triage gains "Ready for a human" only where its Routes are still the shipped two.
  - A Review the Owner edited or renamed stays, with everything that points at it.

## Consequences

- A Session opened at Review stays with its Idea and shows as at a removed Stage. Retro carries
  on the conversation before it, which is the one Review carried on.
- A moved Idea's `stage:` label is swapped for Retro's on the next sync, as any board change.
- A merged PR that closes the Idea's Issue makes the Idea Done on the next sync, usually before
  its Route to Retro is taken. The Owner reaches Retro from the Done sheet's Move to, which opens
  the Issue again until Retro finishes it. Review's "Merged" had the same race.

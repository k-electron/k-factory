# 10. Flows are lines over shared Stages, and a Move picks the Flow

Amended by ADR 0017: an eighth Flow, Small, and Routes that share a name.

Amended by ADR 0071: Build merges, and Review is no longer a default Stage, so the lines run from Build or Implement straight to Retro.

Amended by ticket 744: before the first install, the upgrades that carried older installs onto today's defaults were dropped, with the frozen defaults they read. A new install writes today's Stages, Routes and Flows once, at today's schema, and a database older than schema 15 is refused.

Matt Pocock's process is not one line of Stages: it is a main flow (grill, spec, tickets, build, review, retro) with on-ramps that start elsewhere (wayfinder, triage, diagnosing a bug) and one-question detours (prototype, research, and deciding one question of a wayfinder map). The owner asked for the flows he works through to be offered as kinds of pipeline, with each Idea showing which one it is going through (#98). So the Pipeline keeps one global set of Stages (ADR 0007), and a **Flow** is a named, coloured, ordered list of those Stages. Stages that several Flows share, like Build, Review and Retro, are interchanges.

## Decision (#99)

- Seven default Flows, in this order: Grill (blue), Wayfinder (purple), Triage (amber), Diagnose (red), Prototype (green), Research (teal), Decide (pink). Chart, Triage, Research and Decide are new Stages; Wayfind now resolves one ticket of the map that Chart draws.
- An Idea carries the Flow it is on; the Idea queue is on none, and Done keeps the last one.
- A Move to a Stage keeps the Idea's Flow while that Flow goes through the Stage, else puts it on the first Flow, in order, that does. A Route that leaves a Flow ("Too big: chart a map", "Needs a prototype", "Answered") therefore changes Flow without Routes knowing about Flows.
- A Move may name the Flow (`flowId`), which must go through the Stage; naming a Flow alone goes to its first Stage.
- Continue carries on the Session the Idea last used at a Stage of its Flow, opened or carried on there, so a detour is left behind: back on Grill from a Prototype, the grilling carries on ("reference it from the original idea thread", ask-matt). Off any Flow, it carries on the newest Session, as before.
- Every grilling Stage (Grill, Decide) runs `/grill-with-docs`, and Grill, Spec and Tickets carry on one conversation while Build starts fresh, as the owner set them. Decide is a seventh Flow (pink): each decision a wayfinder map spawns becomes an Idea of its own on Decide, Prototype or Research.
- A Stage added in Settings is on no Flow until Flows can be edited; removing a Stage takes it off its Flows. An Idea at such a Stage is on no Flow, rather than on a Flow whose line doesn't reach it.
- Existing installs: the new Stages arrive with their Routes; an unedited Wayfind Prompt moves to its new default (ADR 0009's rule for Prompts); Grill's "Too big: chart a map" goes to Chart while it still goes to Wayfind; and each Idea joins the first Flow with its Stage (none for a Stage no Flow goes through). Flows find the Stages by name, so a renamed default Stage is left off its Flow.

## Why the Pipeline stays

#98 first had Flows replace the Pipeline. They don't: the Stages, their Settings, Workspace Overrides and Done all stay as ADR 0007 has them, and "Pipeline" now names the Stages with the Flows drawn through them. This ADR amends 0007 rather than replacing it.

## Considered Options

- **One Pipeline per flow, each with its own Stages.** Rejected: Build, Review and Retro would be copied once per flow, and a Route from one flow to another would cross Pipelines.
- **A Flow tag on the Idea with no Stage list.** Rejected: the board could not draw a line per Flow, and a Move could not tell when an Idea changed Flow.
- **Routes that name the Flow they go to.** Rejected for now: the first-Flow rule gives the same answer for every default Route, with nothing to keep in step.

## Later changes to the defaults

Migration 7 reads today's `DEFAULT_STAGES`, `DEFAULT_ROUTES` and `DEFAULT_FLOWS`. The next change to any of them freezes today's values first, as `AI_DLC_STAGES` was frozen here, so migration 7 stays as it ran (ADR 0009).

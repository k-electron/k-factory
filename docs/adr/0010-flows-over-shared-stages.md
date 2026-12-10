# 10. Flows are lines over shared Stages, and a Move picks the Flow

Matt Pocock's process is not one line of Stages: it is a main flow (grill, spec, tickets, build, review, retro) with on-ramps that start elsewhere (wayfinder, triage, diagnosing a bug) and one-question detours (prototype, research). The owner asked for the flows he works through to be offered as kinds of pipeline, with each Idea showing which one it is going through (#98). So the Pipeline keeps one global set of Stages (ADR 0007), and a **Flow** is a named, coloured, ordered list of those Stages. Stages that several Flows share, like Build, Review and Retro, are interchanges.

## Decision (#99)

- Six default Flows, in this order: Grill (blue), Wayfinder (purple), Triage (amber), Diagnose (red), Prototype (green), Research (teal). Chart, Triage and Research are new Stages; Wayfind now resolves one ticket of the map that Chart draws.
- An Idea carries the Flow it is on; the Idea queue is on none, and Done keeps the last one.
- A Move to a Stage keeps the Idea's Flow while that Flow goes through the Stage, else puts it on the first Flow, in order, that does. A Route that leaves a Flow ("Too big: chart a map", "Needs a prototype", "Answered") therefore changes Flow without Routes knowing about Flows.
- A Move may name the Flow (`flowId`), which must go through the Stage; naming a Flow alone goes to its first Stage.
- A Stage added in Settings is on no Flow until Flows can be edited; removing a Stage takes it off its Flows.
- Existing installs: the new Stages arrive with their Routes, unedited parts move to the new defaults (ADR 0009's rule), and each Idea joins the first Flow with its Stage.

## Considered Options

- **One Pipeline per flow, each with its own Stages.** Rejected: Build, Review and Retro would be copied six times, and a Route from one flow to another would cross Pipelines.
- **A Flow tag on the Idea with no Stage list.** Rejected: the board could not draw a line per Flow, and a Move could not tell when an Idea changed Flow.
- **Routes that name the Flow they go to.** Rejected for now: the first-Flow rule gives the same answer for every default Route, with nothing to keep in step.

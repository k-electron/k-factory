# 9. Stages offer routes; any Stage can finish an Idea

Each Stage keeps an ordered list of routes: named Moves to another Stage or to Done. Routes are what an Idea offers first and what the board draws, but they don't restrict Moves: the Stage picker still lists every Stage, the Idea queue and Done. Any Stage can finish an Idea. This replaces "Only an Idea at the last Stage can be finished" in ADR 0007.

The owner asked why the Pipeline was linear, then for "branching" and the ability to skip steps (#56). His work loops between Build and Review, goes back for more grilling, skips the spec for a small fix, and stops early.

## Considered Options

- **A graph that restricts Moves to its edges.** Rejected: the owner moves Ideas freely today, and a missing edge would block him for no gain.
- **Only "back" and "skip" buttons, computed from Stage order.** Rejected: they can't name a reason ("Changes requested") or express a loop that isn't one step back.
- **Parallel tracks** (one Idea in two Stages). Left open on #56 until the owner sees routes working.

## How routes work (#61, #62)

- A route is `{ id, name, toStageId }`; `toStageId` null finishes the Idea. A route can't go to its own Stage. An empty name is shown as the target's ("Move to Spec", "Finish").
- A Move along a route sends the route's id. The server refuses a route that doesn't start at the Idea's Stage, then moves as a Move to that Stage would: the target Stage's Session policy and Prompt apply. The Move's History line keeps the route's name as it was: "Review → Build: Changes requested".
- Removing a Stage removes its routes and the routes to it.
- New installs and existing ones get default routes: the defaults where Stage names match, else a route to the next Stage, and a Finish route on the last Stage.

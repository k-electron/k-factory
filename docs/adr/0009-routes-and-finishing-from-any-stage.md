# 9. Stages offer Routes; any Stage can finish an Idea

Amended by ADR 0072: a Route carries a one-line reason and may be its Stage's suggested Route; a Stage with two or more Routes and none suggested is a Fork.

Amended by ticket 744: before the first install, the upgrades that carried older installs onto today's defaults were dropped, with the frozen defaults they read. A new install writes today's Stages, Routes and Flows once, at today's schema, and a database older than schema 15 is refused.

Each Stage keeps an ordered list of Routes: named Moves to another Stage or to Done. Routes are meant to be what an Idea offers first (#63) and what the board draws (#65), but they don't restrict Moves: the Stage picker still lists every Stage, the Idea queue and Done. Any Stage can finish an Idea. This replaces "Only an Idea at the last Stage can be finished" in ADR 0007.

The owner asked why the Pipeline was linear, then for "branching" and the ability to skip steps (#56). His work loops between Build and Review, goes back for more grilling, skips the spec for a small fix, and stops early.

## Considered Options

- **A graph that restricts Moves to its edges.** Rejected: the owner moves Ideas freely today, and a missing edge would block him for no gain.
- **Only "back" and "skip" buttons, computed from Stage order.** Rejected: they can't name a reason ("Changes requested") or express a loop that isn't one step back.
- **Parallel tracks** (one Idea in two Stages). Left open on #56 until the owner sees Routes working.

## How Routes work (#61, #62)

- A Route is `{ id, name, toStageId }`; `toStageId` null finishes the Idea. It is created with `to`, as a Move is. A Route can't go to its own Stage. An empty name is shown as the target's ("Move to Spec", "Finish").
- A Move along a Route sends the Route's id. The server refuses a Route that doesn't start at the Idea's Stage, then moves as a Move to that Stage would: the target Stage's Session policy and Prompt apply. The Move's History line keeps the Route's name as it was (none for an unnamed Route, whose target says it all): "Review → Build: Changes requested".
- Removing a Stage removes its Routes and the Routes to it.
- Settings edits each Stage's Routes (#64): a Route's name and where it goes change in place and keep its position; Routes save as they change, apart from the Stage's own Save.
- New installs and existing ones get default Routes: the defaults where Stage names match (ignoring case) and the target still exists; a Stage left with no way forward gets a Route to the next Stage, or a Finish Route when it is last.

## The AI-DLC defaults (#83)

The default Pipeline became Matt Pocock's full AI-DLC (#74), and its Routes are taken exactly as written, with no way forward made up. Prototype's only Route, "Answered", goes back to Grill, and a made-up Route to the next Stage would send a prototype on to Spec without the fresh grilling that reads its verdict. Research's findings go back the same way (#893): its first Route is "Answered" to Grill, before its unnamed Finish, and an install whose Research Routes are still the shipped Finish alone gains it. Routes never restrict Moves, so any Stage can still be reached by a plain Move.

Each install, new or old, is upgraded once:

- **New Stages.** Wayfind, Prototype, Retro and Diagnose are added after the default Stage before them, unless a Stage already has the name.
- **Removed or renamed Stages.** A first-install Stage the owner removed or renamed doesn't come back.
- **Stage settings.** A first-install Stage takes the new default Prompt, policy and Launch options, each one only where the owner left it as it was.
- **Routes.** A Stage whose Routes are still exactly the first defaults gets the new default Routes. Any other Stage keeps its own Routes and gains the default Routes to the added Stages.

A new install starts on the first Pipeline and goes through the same upgrade, so there is one way to reach the defaults. The routes rule above, of a Route to the next Stage or a Finish Route when a Stage is left with no way forward, still applies to the first defaults, through migrations that stay as they ran.

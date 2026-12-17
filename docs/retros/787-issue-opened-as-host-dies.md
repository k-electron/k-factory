# Retro: an Issue opened as the Host dies (#787)

## What happened

The Owner asked how the store and GitHub stay in step without a two-phase commit. Opening an Idea's Issue is two steps: GitHub creates it, then the store records its number. A crash or a lost answer between them left the Idea with no Issue and an orphan Issue on GitHub; for a decision whose Issue had already gone under its parent's, the next sync adopted it as a second decision. An Idea added while GitHub was down never got an Issue unless it moved from the queue.

## What we changed

- The Issue's body carries a hidden marker naming its Idea; reads strip it.
- A sync links an Issue whose marker names an Idea without one, in the Workspace read and in a parent's sub-issues, before it adopts anything.
- A sync then opens Issues for Ideas still without one.
- A parent's sub-issues are read before pending decisions are put under it, so one already there isn't put there twice; a listed decision is no longer "on its way".
- The harness gained `crash()` (keeps only what the database had committed) and fake gh `gh-fail-answers` (makes the change, then fails), and `gh-hold-answers` can name one call.

## What went well

- The four tests went red for exactly the reasons in the issue before any code changed.
- The marker kept the fix inside the existing read path: no new table, no outbox.

## What to watch

- An edit of the body from the board drops the marker. That's fine once linked, which is the only time an edit happens.
- An Idea whose Issue can never open (a title GitHub refuses) tries once a sync. That is one failed call a minute while the board is open, which we accept.

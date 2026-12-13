# Capture

Add an Idea before it is forgotten. You do it daily, often in a spare moment, so it takes a
title and one tap. The words in bold are defined in the [glossary](../../GLOSSARY.md).

## Add an Idea

<img alt="A Workspace's board on a phone with Price alerts typed into the Drop an Idea field, beside the Idea queue" src="../screenshots/add-idea-light.png" width="300">

1. Open the Workspace from [Home](check.md#see-every-workspace-at-a-glance).
2. Type a title in **Drop an Idea…** at the top of the board.
3. Tap **+**. The Idea joins the **Idea queue**, and the field is ready for the next one.

An Issue labelled `idea` is opened for it in the Workspace's repo on GitHub
([ADR 0011](../adr/0011-the-issue-opens-when-the-idea-is-added.md)). If GitHub can't be
reached, the Idea says **Not synced yet** and the next sync opens it.

## Add its notes

1. Tap the Idea in the Idea queue. Its sheet opens.
2. Write what Claude should know in **Notes**. They become the body of its Issue on GitHub, and
   most Flows' first Prompt types them in for Claude when its Session opens.

## Pick its Flow and start it

The Idea waits in the queue until you start it.

1. In its sheet, open **Flow**. Each Flow says in one line when to pick it, like Grill's "Most
   Ideas: grill, spec, tickets, build, review" or Diagnose's "A bug: find the cause, fix it,
   review". The lines are yours to change in Settings.
2. Tap **Start** (it names the Flow). The Idea moves to the Flow's first Stage and its Session
   opens, as on your [first day](first-day.md#pick-a-flow-and-start).

You can also drag it from the queue onto any Stage's stop (see [Steer](steer.md#drag-a-chip)).

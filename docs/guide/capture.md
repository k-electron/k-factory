# Capture

Add an Idea before it is forgotten. You do it daily, often in a spare moment, so it takes a
title and one tap. The words in bold are defined in the [glossary](../../GLOSSARY.md).

## Add an Idea

<p>
  <img alt="A Workspace's board on a phone with Price alerts typed into the Drop an Idea field; the Idea queue is in the spotlight" src="../screenshots/add-idea-phone-light.png" width="250">
  <img alt="A Workspace's board on a desktop with Price alerts typed into the Drop an Idea field; the Idea queue is in the spotlight" src="../screenshots/add-idea-desktop-light.png" width="500">
</p>

1. Open the Workspace from [Home](check.md#see-every-workspace-at-a-glance).
2. Type a title in **Drop an Idea…**, under the Idea queue's chips.
3. Tap **+**. The Idea joins the **Idea queue** just above the field, and the field is ready for
   the next one.

A long Idea queue shows its five newest Ideas. Tap **Show all** under them to see the rest, and
**Show fewer** to fold them again; your device remembers which, for each Workspace. The Flows
stay on the first screen however many Ideas wait. On a computer the queue spans the board above
the Flows, its chips side by side, and the field under them is wide enough to show a title
whole.

An Issue labelled `idea` is opened for it in the Workspace's repo on GitHub
([ADR 0011](../adr/0011-the-issue-opens-when-the-idea-is-added.md)). If GitHub can't be
reached, the Idea says **Not synced yet** and the next sync opens it.

## Add an Idea from Home

<p>
  <img alt="Home on a phone with the Add an Idea dialog open: Price alerts added to alpha's Idea queue, and Stream the export being typed; the dialog is in the spotlight" src="../screenshots/capture-phone-light.png" width="250">
  <img alt="Home on a desktop with the Add an Idea dialog open: Price alerts added to alpha's Idea queue, and Stream the export being typed; the dialog is in the spotlight" src="../screenshots/capture-desktop-light.png" width="500">
</p>

You don't have to open the Workspace first.

1. On [Home](check.md#see-every-workspace-at-a-glance), tap **+** (Add Idea) at the top right.
   **Add an Idea** opens with the keyboard up.
2. Type a title. **Workspace** is already set to the one you last added an Idea to on this
   phone, or the first Workspace on Home; pick another if it belongs elsewhere. What you typed
   goes with it, even letters typed as the pick lands.
3. Tap **Add Idea**, or press Enter. The Idea joins that Workspace's **Idea queue**, its chip
   shows under the field, and the field is ready for the next one. Tap a chip to open the Idea.
4. Tap **Done**. You're on Home, as you left it.

If you close it half-typed, the words wait for you, in this dialog and in that Workspace's
**Drop an Idea…** field. While the Host can't be reached, **Add Idea** says it waits for the Host
and adds nothing by itself; tap it once the Host is back.

From a Session's page, tap **⋯** (More) at the top right, then **Add Idea…**: the same dialog
opens on that Session's Workspace, and **Done** leaves you on the Session as it was.

To get there in one tap, keep k-factory's address with `/capture` at the end as a bookmark, or
add it to your phone's home screen. Opening it shows Home with **Add an Idea** already open; tap
**Done** and you're on Home.

## Bring on an issue someone else opened

An issue opened in the Workspace's repo by someone outside it, an **Outside Issue**, stays off
the board until you say so.

1. On GitHub, label the issue `idea`.
2. After the next sync it shows at **Triage** on the Triage Flow, ready for `/triage`. No
   Session opens until you open one.

A `stage:` label on it places it at that Stage instead. Move it if Triage isn't right. With no
Triage Flow, it waits in the Idea queue like an issue you opened yourself.

## Add its notes

<p>
  <img alt="The Keyboard shortcuts sheet on a phone in the Idea queue, its Notes field in the spotlight with a line of notes typed in" src="../screenshots/idea-notes-phone-light.png" width="250">
  <img alt="The Keyboard shortcuts sheet on a desktop in the Idea queue, its Notes field in the spotlight with a line of notes typed in" src="../screenshots/idea-notes-desktop-light.png" width="500">
</p>

1. Tap the Idea in the Idea queue. Its sheet opens.
2. Write what Claude should know in **Notes**. They become the body of its Issue on GitHub, and
   most Flows' first Prompt types them in for Claude when its Session opens.

## Pick its Flow and start it

<p>
  <img alt="An Idea's sheet on a phone with its Flow picker open in the spotlight: Grill picked, then Small, Wayfinder, Triage, Diagnose, Prototype, Research and Decide, each with when to pick it" src="../screenshots/flow-picker-phone-light.png" width="250">
  <img alt="An Idea's sheet on a desktop with its Flow picker open in the spotlight: Grill picked, then Small, Wayfinder, Triage, Diagnose, Prototype, Research and Decide, each with when to pick it" src="../screenshots/flow-picker-desktop-light.png" width="500">
</p>

The Idea waits in the queue until you start it.

1. In its sheet, the picked Flow's line under **Flow** says when to pick it, like Grill's "Most
   Ideas start here: grill it into shape". Open **Flow** to see every Flow's, like Diagnose's
   "Something's broken: find the cause, then fix"; the line under it follows your pick. The
   lines are yours to change in Settings.
2. Tap **Start** (it names the Flow). The Idea moves to the Flow's first Stage and its Session
   opens, as on your [first day](first-day.md#pick-a-flow-and-start).

You can also drag it from the queue onto any Stage's stop (see [Steer](steer.md#drag-a-chip)).

# Configure

Tune Stages, Prompts, Routes and defaults. You do it rarely, usually at a desk, and each change
saves as you make it. The words in bold are defined in the [glossary](../../GLOSSARY.md).

## Open Settings

<p>
  <img alt="Settings on a phone on the Pipeline tab, the list of Stages in the spotlight, each with its Session policy and model" src="../screenshots/settings-phone-light.png" width="250">
  <img alt="Settings on a desktop on the Pipeline tab, the list of Stages in the spotlight, each with its Session policy and model" src="../screenshots/settings-desktop-light.png" width="500">
</p>

On Home, tap the settings button at the top. Settings has two tabs, and opens on the one you
picked last on this Device, **Pipeline** the first time. Each tab has its own address,
`/settings?tab=pipeline` and `/settings?tab=k-factory`, so a link opens it, and the phone's Back
returns to the tab before.

**Pipeline**:

1. **Stages**, in Pipeline order, each with its Session policy and model, and **New Stage** at
   the end. Changes apply to Sessions opened from now on; running Sessions keep what they
   started with. To put a Stage in another place, drag it by its handle (⋮⋮) before its name:
   on a phone, hold the handle a moment until the row lifts. With a keyboard, Space on the
   handle picks it up, the arrow keys move it and Space drops it; Escape puts it back.
2. **Flows**: each Flow's line, labelled **When to pick it**, shown when an Idea starts, like
   Grill's "Most Ideas start here: grill it into shape". Edit it where it stands; it saves when
   you leave the field.

**k-factory**:

1. **Appearance**: Follow the phone, Light or Dark, on this Device only
   ([ADR 0024](../adr/0024-the-appearance-follows-the-device.md)).
2. **Keyboard**, on a computer only: the single keys for the frequent jobs. **U** goes up, as
   the arrow at the top does. **N** opens the next Session that needs you, in Home's order, and
   from one of them the one after it. **V** switches a Session between Chat and TUI.
   **C** adds an Idea, from Home or a Session. **Enter** opens a focused chip's sheet. A key never
   acts while you type in a field or the terminal, or while a dialog, sheet or menu is open.
3. **Version**: the commit the Host runs, how its last Update went, and **Update now**.
4. **Design**: the way to the **Design** page, in the first screen even on a small phone.
5. **Plan usage**, with **Carry on after the plan's limit**: on, as it starts, a Session the
   plan's limit stopped is sent "The plan's limit has reset. Carry on where you stopped." once
   the limit resets (see [Check](check.md)).
6. **Sessions**, with **Carry on after a Session stops**: on, as it starts, a Session that
   stopped by itself, as when Claude Code crashed or the Host restarted, carries on in its
   conversation (see [Intervene](intervene.md)).

<p>
  <img alt="Settings on a phone on the k-factory tab, Appearance in the spotlight: Follow the phone, Light and Dark" src="../screenshots/settings-k-factory-phone-light.png" width="250">
  <img alt="Settings on a desktop on the k-factory tab, Appearance in the spotlight: Follow the phone, Light and Dark" src="../screenshots/settings-k-factory-desktop-light.png" width="500">
</p>

## Edit a Stage

<p>
  <img alt="The Spec Stage's editor on a phone, its Prompt in the spotlight, starting with /to-spec, then Session policy set to Continue" src="../screenshots/stage-editor-phone-light.png" width="250">
  <img alt="The Spec Stage's editor on a desktop, its Prompt in the spotlight, starting with /to-spec, then Session policy set to Continue" src="../screenshots/stage-editor-desktop-light.png" width="500">
</p>

Tap a Stage's row. Its editor opens, and every field saves on its own when you leave it or make
a choice ([ADR 0044](../adr/0044-settings-lists-stages-and-saves-each-edit.md)).

- **Prompt:** what a Move here types into the Session, not sent
  ([ADR 0006](../adr/0006-a-move-opens-its-session-with-the-prompt-unsent.md)). It can use
  `{{title}}`, `{{notes}}` and `{{issue}}` from the Idea.
- **Session policy:** **Fresh** starts a new Claude conversation; **Continue** carries on the
  Idea's last one, for Stages that build on it.
- **Return Prompt,** on a Continue Stage only: typed instead of the Prompt when an Idea comes
  back here in the same conversation. Leave it empty to type the Prompt again
  ([ADR 0018](../adr/0018-a-return-to-a-stage-types-its-return-prompt.md)).
- **Model**, **Effort** and **Advisor:** the Launch options a Session here starts with, fixed
  for that Session's life.
- **Routes:** the Moves an Idea here offers first, in order. Name one and pick where it goes,
  typing a few letters to filter the Stages. Under its name, its reason says when to take it,
  in one line, like Spec's "If the spec left questions open"; it saves when you leave the field,
  and the Idea's sheet shows it under the Route. Drag it by its handle (⋮⋮) to another place,
  as the Stages are dragged. Its **More** (⋯) has **Suggest this Route**, which makes it the
  Stage's suggested next step, offered first on the sheet with "Suggested:" and its reason,
  and takes the mark off the Stage's other; **Stop suggesting** on the suggested one. A Stage
  with two or more Routes and none suggested shows them as equal choices, each with its reason
  ([ADR 0072](../adr/0072-a-stage-suggests-its-next-step-or-forks-and-each-route-says-why.md)). More also moves it up or down, or
  removes it at once: a Route is made again in one step. Every Stage can still be picked
  ([ADR 0009](../adr/0009-routes-and-finishing-from-any-stage.md)).
- **This Stage**, at the foot: its **Name**, which is also the editor's title.
  **Place in the Pipeline** puts the Stage anywhere in one pick: **First**, **Last**, or
  **After** the Stage it should follow. Type a few letters to filter the places. **Remove Stage** asks first:
  its Prompt, Launch options and Overrides go, and a Stage that holds Ideas can't be removed.
  While it asks, the phone's Back closes the question and leaves the editor open.

## Override a Workspace's Launch options

<p>
  <img alt="Workspace settings on a phone for alpha, its Launch options in the spotlight: Every Stage follows the Pipeline, and Override a Stage" src="../screenshots/workspace-settings-phone-light.png" width="250">
  <img alt="Workspace settings on a desktop for alpha, its Launch options in the spotlight: Every Stage follows the Pipeline, and Override a Stage" src="../screenshots/workspace-settings-desktop-light.png" width="500">
</p>

1. On a Workspace's board, tap the **Workspace settings** button at the top. The sheet, titled
   with the Workspace's name, has its own address, `/w/<workspace>/settings`, so a link opens it,
   and the phone's Back closes it.
2. Under **Launch options for this Workspace**, the sheet lists only the Stages this Workspace
   overrides; with none, it says **Every Stage follows the Pipeline.**
3. Tap **Override a Stage** and pick the Stage, typing a few letters to filter the list if you
   like. Its row comes with its options at the Pipeline's values, written **Pipeline (…)**; pick
   another value for any of them. Running Sessions keep the options they started with.
4. Picking a Pipeline value again takes that Override off, and with the Stage's last one its row.
5. The sheet also says how Skills setup stands (**Matt's skills: set up** once done, with
   **Set up** until then) and renames the Workspace, and deletes it, after asking; the phone's Back closes
   that question onto the sheet. Its folder is never touched. Home takes the deleted Workspace's
   place, so the phone's Back from Home never opens it again.

## Updates

<p>
  <img alt="Settings on a phone on the k-factory tab: the Version, saying it is up to date, and Update now in the spotlight" src="../screenshots/update-now-phone-light.png" width="250">
  <img alt="Settings on a desktop on the k-factory tab: the Version, saying it is up to date, and Update now in the spotlight" src="../screenshots/update-now-desktop-light.png" width="500">
</p>

The Host updates itself every hour, and Settings' **Version** shows how the last Update went,
with the reason if it failed. To update now, tap **Update now** under it: the same update runs
at once, and a bar takes the Button's place, naming each step (getting main, building and
testing, restarting k-factory). While k-factory restarts, the page says it can't reach the Host
for a few seconds; your Sessions keep running. Then the Version says how it went: the new
version, or why it failed and that it went back. While the last Update failed, Home says so in a
red notice with its reason; **See the Update** opens Settings at the Version, and the notice
goes once an Update works. To update from the Host itself, check its status, read its logs or
remove k-factory, see [setup's Afterwards](../setup.md#afterwards).

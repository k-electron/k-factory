# 15. Tune a Workspace: rename it, its Overrides, delete it

**Status:** as designed (gaps open). As built was walked on main at 8806dc9, 390 × 844 in Chromium
with touch, light and dark; the WebKit walk is the walk ticket's (#292).

## The Intent

| Field             | Answer                                                                                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Configure                                                                                                                                                                                                   |
| Trigger           | A Workspace's name reads wrong; a Stage should start its Sessions differently in this Workspace (a cheaper model for Build here, more effort for Review); or the project is finished or moved               |
| Outcome           | The new name in the board's TopBar; the Override as a row under the Stage's name in the sheet, beside the Pipeline's value; or the Workspace's card gone from Home, seen leaving                            |
| Frequency         | Rarely                                                                                                                                                                                                      |
| Context           | At a desk or on a phone, from the Workspace's own board; not mid-Session                                                                                                                                    |
| Cost of a mistake | Low for a name or an Override: both are edited back. High for delete: the Ideas go and their running Sessions end, and it can't be undone, so it is asked first and sits apart. The folder is never touched |
| Lands on          | The Workspace's board (`/w/:id`)                                                                                                                                                                            |

**One thread:** the Workspace's name. It is the board's TopBar title, the sheet's title, the
value in its Name field and the name in the delete's question, and then the card on Home that
leaves.

## The steps

### Step 1: The Workspace's board

| Part                | As built                                                                                    | As designed                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Place and address   | The board, `/w/:id`                                                                         | Same                                                                                        |
| First screen        | TopBar (the name, the folder; plan meter; Workspace settings at the top right), the board   | Same                                                                                        |
| Primary action      | For this Intent, Workspace settings: a ghost icon Button (`Settings2`), in the first screen | **Workspace settings**, a ghost icon Button with `SlidersHorizontal` (§1.7), 44 px on touch |
| Actions beside it   | The board's own (Intents 6, 7, 10); Up                                                      | Same                                                                                        |
| Way back            | Up to Home                                                                                  | Same                                                                                        |
| Decoration          | The TopBar's hairline; the board's own                                                      | Same                                                                                        |
| Elevation and shade | None                                                                                        | None on this step; the board's chips are their own Storyboards'                             |

### Step 2: Workspace settings

| Part                | As built                                                                                                                                                                                                                                                                                           | As designed                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The sheet at `/w/:id/settings` (§3.1), so Back closes it and a link opens it; a sheet, not yet a Drawer, on a phone (#404)                                                                                                                                                                         | The sheet at `/w/:id/settings` (§3.1), so Back closes it and a link opens it                                                                                                                                                                                                                                                                                                                                                                              |
| First screen        | "Workspace settings" and the folder; Name; "Matt's skills: not set up" and `Set up`; "Launch options for this Workspace" and its line; then Grill, Chart, Wayfind with three Selects each, all "Global (…)"; 14 Stages and 42 Selects in all; Delete Workspace at 2,220 px, about 2.6 screens down | The Workspace's name as the title, "Workspace settings" and the folder under it; Name; the Skills setup line (Intent 14); "Launch options for this Workspace" with the Stages this Workspace overrides, each a row of three Selects, or "Every Stage follows the Pipeline."; `Override a Stage`; then, apart, Delete Workspace. With up to two Overrides, all of it is in the first screen                                                                |
| Primary action      | None stands out; the Name field is first; Delete Workspace is the one filled control, at the foot                                                                                                                                                                                                  | **The Name field**, first: an edit that saves on its own on blur or Enter (§3.5), with no Save. Nothing in the sheet is a default Button, since nothing here creates                                                                                                                                                                                                                                                                                      |
| Actions beside it   | An Override: a Select per option per Stage (§2, "Choosing a value", Select). Set up (default Button). Delete Workspace (destructive Button)                                                                                                                                                        | Changing an Override: its Select, offering "Pipeline (opus)" first, whose pick takes it off (§2.3, Select: a set that grows with the models). Adding one: `Override a Stage`, a Combobox of the Stages (§2.3, past about ten), which adds that Stage's row in place. Set up, an outline Button here, since the board's offer holds its default (Storyboard 14). Delete Workspace: an outline Button with danger text, opening an AlertDialog (§2.3, §3.4) |
| Way back            | Close, Escape or the phone's Back, each back to the board; no swipe down yet (#404)                                                                                                                                                                                                                | Close, a swipe down, Escape or the phone's Back, each back to the board (§3.1)                                                                                                                                                                                                                                                                                                                                                                            |
| Decoration          | None                                                                                                                                                                                                                                                                                               | None: Configure stays dense (§3.12). A row added by Override a Stage fades in and the rows below glide (§1.6 rule 4)                                                                                                                                                                                                                                                                                                                                      |
| Elevation and shade | shadcn's sheet shadow                                                                                                                                                                                                                                                                              | The sheet at `shadow-overlay`, its header on `shade-band`, its face `shade-raised` in dark; the Combobox's and Selects' lists at `shadow-floating`                                                                                                                                                                                                                                                                                                        |

An Override is a Workspace's own value for one Launch option of one Stage (GLOSSARY.md), so the
sheet shows what this Workspace does differently, not the whole Pipeline again. The set of Stages
grows from the Owner's settings: 14 today, judged at 42, where one Select per option per Stage
would be 126 (ADR 0047).

The step's primary action is an edit, not a default Button: editing what exists saves on its
own with no Save (§2, "Editing what exists"; §3.5), so a sheet that only edits has no default,
and its first field, in the first screen, is where the Owner acts.

### Step 3: Delete, asked

| Part                | As built                                                                                                                                    | As designed                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | An AlertDialog over the sheet                                                                                                               | Same: a choice that can't be undone (§2.1)                                                                                                     |
| First screen        | "Delete alpha?", "Its Ideas go too, and their running Sessions end. The folder on your Mac is never touched.", `Delete Workspace`, `Cancel` | `Delete “alpha”?`, "Its Ideas go too, and their running Sessions end. The folder on the Host is never touched.", `Delete Workspace`, `Keep it` |
| Primary action      | `Delete Workspace`, destructive                                                                                                             | **Delete Workspace**, destructive, the only destructive Button (§2.3)                                                                          |
| Actions beside it   | Cancel (outline)                                                                                                                            | `Keep it` (AlertDialog's cancel, outline), named for what it does (§3.4)                                                                       |
| Way back            | Cancel or Escape to the sheet                                                                                                               | Keep it or Escape to the sheet                                                                                                                 |
| Decoration          | None                                                                                                                                        | None (§3.12, "never")                                                                                                                          |
| Elevation and shade | shadcn's dialog shadow                                                                                                                      | `shadow-overlay`, its face `shade-raised` in dark; nothing else                                                                                |

### Step 4: Home, without it

| Part                | As built                                                        | As designed                                                                                                                                        |
| ------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Home, `/`                                                       | Same                                                                                                                                               |
| First screen        | The other Workspaces' cards; the deleted one simply isn't there | The deleted Workspace's card where it was, leaving: it fades out at `close` and the cards below glide up into its place (§1.6 rule 4, lists glide) |
| Primary action      | Opening a Workspace (Intent 1)                                  | Same: this Intent is done                                                                                                                          |
| Actions beside it   | As Storyboard 14's step 1 as built                              | As Storyboard 14's step 1 as designed                                                                                                              |
| Way back            | None                                                            | Same                                                                                                                                               |
| Decoration          | Home's wash                                                     | Home's wash; the leaving card's fade and its neighbours' glide are rule 4's, by transform and opacity                                              |
| Elevation and shade | Cards at `shadow-resting` (#399)                                | Cards at `shadow-resting`, the leaving one too until it is gone                                                                                    |

## The moves

| From step | To step | The Owner's action                        | §1.6 rule                                                                                                                                                                                               | Shared element (the thread)                                                        | As built, if it differs                                                                            |
| --------- | ------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1         | 2       | Taps Workspace settings                   | Rule 1 at `open`: the sheet slides up; a sheet over a page is no page change (rule 5)                                                                                                                   | The TopBar stays put above the sheet, its title the name the sheet's title repeats | The sheet's title doesn't name the Workspace; opening it blocks one frame for 110 to 210 ms (#430) |
| 2         | 2       | Renames, or sets or takes off an Override | The name saves on blur and the TopBar's title behind the sheet changes in place, nothing shifting (rule 3); an Override's row fades in or out as the rows around it glide (rule 4)                      | The name, in the field, the sheet's title and the TopBar                           | The TopBar changes; Override rows never come or go                                                 |
| 2         | 3       | Taps Delete Workspace                     | Rule 1 at `open`: the AlertDialog fades and scales in over the sheet                                                                                                                                    | The name, in the question                                                          | Same                                                                                               |
| 3         | 4       | Taps Delete Workspace                     | The AlertDialog and sheet leave at `close` as the page slides back to Home (rule 5, towards Home); the card fades out and the cards below glide up (rule 4); a cross-fade under reduced motion (rule 8) | The TopBar stays put; the card bearing the name, leaving                           | The card is never drawn, so nothing shows which went                                               |
| 2         | 1       | Closes the sheet                          | Rule 1 at `close`: the sheet slides down whole (#191)                                                                                                                                                   | The TopBar's title, now the new name                                               | Same, without a history entry to Back out of                                                       |

**The outcome lands:** a rename in the TopBar's title, an Override as its row in the sheet, a
delete as the card leaving Home.

## The budget

| Counted from       | As built                                                                                                                 | As designed                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Board, rename      | 3 taps: Workspace settings, Name, Enter                                                                                  | 3 taps: the same                                                                                                                                   |
| Board, an Override | 3 taps (Workspace settings, the option's Select, its value), after up to 2.3 screens of scrolling (about 7 at 42 Stages) | 5 taps the first time (Workspace settings, Override a Stage, the Stage, the option's Select, its value), no scrolling; 3 to change one already set |
| Board, delete      | 3 taps (Workspace settings, Delete Workspace, Delete Workspace), after 2.6 screens of scrolling                          | 3 taps, with Delete in the first screen while there are no more than two Overrides                                                                 |

A first Override costs two taps more than as built and saves the scrolling, which grows with the
Pipeline; every tap picks something. Changing or taking off an Override, the common case once
set, stays at three.

## The branches

| State       | What the Owner sees, and the way on                                                                                                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | No Overrides: "Every Stage follows the Pipeline." above Override a Stage                                                                                                                                                   |
| Loading     | Nothing loads: the sheet draws from the state already loaded. A save past 1 s shows a Spinner in its control (§3.4)                                                                                                        |
| Failed      | A failed rename or Override shows a Callout at its field, the text kept (§3.10). A failed delete shows inside the AlertDialog, which stays open (§3.4)                                                                     |
| Offline     | The Host notice shows under the TopBar (ADR 0040). The Name keeps what is typed and saves once the Host answers (ADR 0050); Selects, Override a Stage and Delete Workspace are off, saying "Waits for the Host" (ADR 0041) |
| Waiting     | A Waiting Session in this Workspace still shows on its chip behind the sheet and in the page title's count; settings don't hide it                                                                                         |
| Wide screen | The sheet comes from the right (§2.1) beside the board, which stays visible under the overlay                                                                                                                              |

A Missing Workspace's settings still rename and delete it; its Overrides stay, since its Ideas
keep them.

## Gaps

| Step | As built                                                                                      | As designed                                                                                    | Ticket |
| ---- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------ |
| 1    | `Settings2` for Workspace settings                                                            | `SlidersHorizontal` (§1.7)                                                                     | #183   |
| 2    | Every Stage's three Selects, "Global (…)"; Delete 2.6 screens down; the title doesn't name it | Only the overridden Stages, Override a Stage (Combobox), "Pipeline (…)"; the name as the title | #357   |
| 2, 3 | Delete opened by a destructive Button; `Cancel`; no quotes in the title                       | An outline Button with danger text; `Keep it`; `Delete “alpha”?` (§3.4)                        | #183   |
| 3    | "The folder on your Mac"                                                                      | "The folder on the Host" (§4, glossary words)                                                  | #184   |
| 1, 2 | Opening the sheet blocks one frame for 110 to 210 ms                                          | The sheet slides up with no frame over 100 ms                                                  | #430   |
| 2    | The sheet's top edge can move as its content changes                                          | Fixed heights on a phone, scrolling inside                                                     | #191   |
| 2, 3 | shadcn's own shadows                                                                          | `shadow-overlay`, `shade-band` header, `shadow-floating` lists                                 | #356   |
| 2    | Set up is a default Button in the sheet                                                       | An outline Button; the sheet has no default                                                    | #355   |
| 4    | The deleted card isn't drawn                                                                  | It leaves where it was and the cards below glide up                                            | #358   |

## The walk

`e2e/storyboard-15-tune-a-workspace.spec.ts` (#292) walks it as built on a phone, light and dark,
as far as it holds: the board, with Workspace settings in its first screen (the offer already
answered Not now). Opening the sheet blocks one frame for 110 to 210 ms (#430), so the walk stops on
the board until #430 is done; then it goes on through the sheet (Set up its default, #355; Delete
Workspace below the first screen, #357), the AlertDialog and Home without the Workspace, 3 taps,
and renaming as a fork of its own. It saves a picture of each step, light and dark, in the test
output folder, never the repo.

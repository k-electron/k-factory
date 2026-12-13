# 17. Tune k-factory itself: Appearance, see the Update

**Status:** as designed (gaps open). As built was walked on main at 8806dc9, 390 × 844 in Chromium
with touch, light and dark; the WebKit walk is the walk ticket's (#292).

## The Intent

| Field             | Answer                                                                                                                                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Configure                                                                                                                                                                                                             |
| Trigger           | This Device's light or dark doesn't suit (late at a desk, a phone that follows the sun); or the Owner wonders whether the Host runs the newest `main` after a merge, or why an Update failed                          |
| Outcome           | The whole page and its terminal cross-fade to the chosen Appearance in one frame, the choice shown Selected; or the Version shows the commit the Host runs and how its last Update went, with the reason if it failed |
| Frequency         | Rarely: the Appearance about once per Device; the Update after a run of merges, or when it failed                                                                                                                     |
| Context           | Either: a phone in a short visit, or a desk                                                                                                                                                                           |
| Cost of a mistake | Low: an Appearance is picked again; reading the Version changes nothing                                                                                                                                               |
| Lands on          | Home (`/`); for a failed Update, Home's notice about it                                                                                                                                                               |

**One thread:** Settings' **k-factory** tab, named the same in the tab and the address
(`/settings?tab=k-factory`); from a failed Update, the word "Update", from the notice's
`See the Update` to the Version's last Update; and the Appearance's name ("Dark"), on the picked
item and then on the whole page.

## The steps

### Step 1: Home

| Part                | As built                                                                                                                                                                                                              | As designed                                                                                                                                                                                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Home, `/`                                                                                                                                                                                                             | Same                                                                                                                                                                                                                                                                                                |
| First screen        | As Storyboard 14's step 1 as built. A failed Update shows as Home's notice under the TopBar: "The last Update failed" and its reason's first line, in the danger colour as an alert, with See the Update (ticket 176) | As Storyboard 14's step 1 as designed. A failed Update shows as Home's notice under the TopBar (§3.2, "A failed Update"): "The last Update failed" and its reason's first line, in the danger colour as an alert (`role="alert"`: an Update is work that failed, §1.1, §3.2), with `See the Update` |
| Primary action      | For this Intent, Settings: a ghost icon Button in the TopBar. With the notice, See the Update, an outline Button in it, going to Settings and gliding to the Version                                                  | **Settings**, a ghost icon Button, 44 px on touch. With the notice, **See the Update**, an outline Button in it, going to the k-factory tab's Version                                                                                                                                               |
| Actions beside it   | As Storyboard 14's step 1                                                                                                                                                                                             | Same                                                                                                                                                                                                                                                                                                |
| Way back            | None                                                                                                                                                                                                                  | Same                                                                                                                                                                                                                                                                                                |
| Decoration          | Home's wash                                                                                                                                                                                                           | Same; none on the notice (§3.12, "never")                                                                                                                                                                                                                                                           |
| Elevation and shade | Cards at `shadow-resting` (#399)                                                                                                                                                                                      | Cards at `shadow-resting`; the notice a flat band (§1.5)                                                                                                                                                                                                                                            |

### Step 2: Settings, picking the k-factory tab

| Part                | As built                                                                                                                                   | As designed                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Settings, `/settings`, one page                                                                                                            | Settings, `/settings?tab=`, the tab named in the address (§3.1), opening on the tab this Device picked last (§3.9); Pipeline the first time       |
| First screen        | Stages and their rows; Appearance starts 2,180 px down and Version 2,544 px, past 14 Stages, New Stage and eight Flow lines: three screens | TopBar; the Tabs, **Pipeline** and **k-factory**; under them the picked tab's content                                                             |
| Primary action      | Scrolling three screens to Appearance                                                                                                      | **The k-factory tab** (Tabs: sibling sections of different content, fixed and fitting the phone, §2.3)                                            |
| Actions beside it   | As Storyboard 16's step 2                                                                                                                  | The Pipeline tab, and its content (Storyboard 16)                                                                                                 |
| Way back            | Up to Home                                                                                                                                 | Up to Home. Picking a tab adds a history entry (§3.1), so the phone's Back returns to the tab before                                              |
| Decoration          | The sections rise in on the first draw                                                                                                     | Same; the picked tab's underline slides to it at `open`, in `foreground`: motion saying where the pick went, which §3.12 allows on Settings' Tabs |
| Elevation and shade | None                                                                                                                                       | Line Tabs flat on the page; the picked tab is Selected (`accent` and a `foreground` underline), never raised                                      |

### Step 3: The k-factory tab

| Part                | As built                                                                                                                                                                     | As designed                                                                                                                                                                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The foot of `/settings`                                                                                                                                                      | `/settings?tab=k-factory`; a link to `#version` lands on the Version                                                                                                                                                                                                       |
| First screen        | Scrolled to it: Appearance ("On this Device only.", Follow the phone, Light, Dark); Plan usage; Design and `Show the design language`; Version's commit, cut off at the foot | **Appearance** ("On this Device only." and the three choices); **Version**: the commit the Host runs, and how its last Update went ("Updated 3 h ago", "Up to date", or "Failed 20 min ago" and its reason); Plan usage; Design. All in the first screen of a 390 px phone |
| Primary action      | The Appearance's ToggleGroup                                                                                                                                                 | **The Appearance's ToggleGroup** (two to four fixed options with short labels, §2.3), 44 px on touch; the Version is read, not acted on                                                                                                                                    |
| Actions beside it   | `Show the design language`, an outline Button to the Design page (Intent 18)                                                                                                 | Same: `Show the design language`, outline, going to a place (Intent 18)                                                                                                                                                                                                    |
| Way back            | Up to Home                                                                                                                                                                   | Same                                                                                                                                                                                                                                                                       |
| Decoration          | None beyond the first draw's rise                                                                                                                                            | None: Settings stays dense (§3.12)                                                                                                                                                                                                                                         |
| Elevation and shade | The picked Appearance Selected: `accent` with a `foreground` border (ticket 441)                                                                                             | None; the picked Appearance is Selected (`accent` with a `foreground` border, §1.1), never raised. A failed Update in the Version is a status Alert inside it, flat (§3.10)                                                                                                |

## The moves

| From step | To step | The Owner's action                | §1.6 rule                                                                                                                                        | Shared element (the thread)                        | As built, if it differs                                                             |
| --------- | ------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1         | 2       | Taps Settings                     | Rule 5: the page slides forward; the TopBar stays put                                                                                            | The TopBar                                         | Same                                                                                |
| 1         | 3       | Taps See the Update in the notice | Rule 5: forward to Settings on the k-factory tab, landing on the Version                                                                         | The words "Update", from the notice to the Version | Lands on Settings' one page, gliding to the Version, until the k-factory tab (#359) |
| 2         | 3       | Taps the k-factory tab            | The underline slides to it at `open`; the panel cross-fades at `open` with no layout shift (rules 1 and 3); a fade under reduced motion (rule 8) | The Tabs stay put, and the TopBar                  | A three-screen scroll                                                               |
| 3         | done    | Taps Dark                         | Rule 6: the Appearance cross-fades in one frame, page and terminal together                                                                      | The ToggleGroup, its pick now Selected             | Same (#192 holds it to one View Transition)                                         |

**The outcome lands:** the page cross-fading to the Appearance picked, that item Selected; or
the Version saying how the last Update went, in the first screen.

## The budget

| Counted from                | As built                                             | As designed                                                                        |
| --------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Home, pick an Appearance    | 2 taps (Settings, Dark), after a three-screen scroll | 3 taps (Settings, k-factory, Dark), no scroll; 2 once the Device remembers the tab |
| Home, see the last Update   | 1 tap (Settings), after a three-screen scroll        | 2 taps (Settings, k-factory), no scroll; 1 once the Device remembers the tab       |
| Home's failed-Update notice | 1 tap: See the Update                                | 1 tap: See the Update                                                              |

The tab costs a tap the first time and saves three screens of scrolling, six at three times
today's Stages; this Intent is rare and sits one level down (principle 4). Where it matters most,
a failed Update, the notice brings the Owner there in one tap.

## The branches

| State       | What the Owner sees, and the way on                                                                                                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | No Update has run yet: "No update has run on this Host yet." under the commit. No usage yet: Plan usage says why ("It shows once a Session has replied, on a plan with usage limits.")                                  |
| Loading     | The Version's two lines keep their space; past 1 s a Skeleton of them shows, and the text fades in at `open` (§1.6 rule 9)                                                                                              |
| Failed      | The Version can't be read: a status Alert inside its section says so and what to do (§3.10, a failed read of one card's own data). An Update that failed: its reason in the Version, and Home's notice until a good one |
| Offline     | The Host notice (ADR 0040). The Appearance still works: it is this Device's own (§3.4, what only the Device does stays live). The Version shows what was last read, with its age                                        |
| Waiting     | A Waiting Session anywhere shows in the page title's count                                                                                                                                                              |
| Wide screen | The same two tabs; the k-factory tab's sections in one column at the page's reading width                                                                                                                               |

## Gaps

| Step | As built                                           | As designed                                                                                 | Ticket |
| ---- | -------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------ |
| 2, 3 | Appearance and Version three screens down one page | The k-factory tab, Appearance and Version in its first screen; the Device remembers the tab | #359   |
| 3    | An Appearance switch's parts may fade on their own | One View Transition, page and terminal together                                             | #192   |

## The walk

`e2e/storyboard-17-tune-k-factory.spec.ts` (#292) walks picking an Appearance as built on a phone,
light and dark: Home's Settings, Appearance three screens down the one page (#359), and Dark. 2
taps, each move held to §1.6. It saves a picture of each step, light and dark, in the test output
folder, never the repo. The gap tickets move it to the steps as designed as they build them.

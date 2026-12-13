# 18. Look over the design language as it renders

The template's worked example (ticket 284): drawn first as built, walked on a phone in light and
dark by `e2e/storyboard-18-look-over-the-design-language.spec.ts`, then as designed. Its as-built
column is what the walk holds today.

**Status:** as designed (gaps open).

## The Intent

| Field             | Answer                                                                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Configure                                                                                                                                                              |
| Trigger           | A change to how k-factory looks (a new token, a section added, a spec's UX), or a doubt about a screen: the Owner wants to see the design language as the app draws it |
| Outcome           | The section the Owner came for shows at the top of the Design page, under its sticky bar, in Light or Dark as the Owner picks                                          |
| Frequency         | Rarely: around a change to the look, a few times a week while one is in flight                                                                                         |
| Context           | A phone first, one hand, between other things; sometimes a wide screen at a desk beside a PR                                                                           |
| Cost of a mistake | Low: every step only shows, and Back undoes it. Light and Dark change the Design page only, never the Device's Appearance                                              |
| Lands on          | Home (`/`), the app's front door, with at least one Workspace. An empty Home is Intent 14's first step; from there the way to Settings is the same                     |

## The steps

### Step 1: Home

| Part                | As built                                                                                                           | As designed                                                                                                                                                                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Home page, `/`                                                                                                     | Same                                                                                                                                                                                                                                                                                            |
| First screen        | TopBar (k-factory, Workspaces; Settings icon; `+ Workspace`), then the Workspace cards over the Home wash          | TopBar (k-factory, Workspaces; the plan meter; Add and Settings as ghost icons, Storyboard 14), then Needs you or "Nothing needs you." and the cards (Storyboard 1)                                                                                                                             |
| Primary action      | `+ Workspace`, the one default Button, top right in the TopBar. Not this Intent's: Home's primary serves Intent 14 | Going into a Workspace, its whole card ("Going into one of many things", Cards on Home, §2.4), with no default Button; only a Needs-you row's action is ever Home's default (Storyboard 1). None is this Intent's, which is rare: New Workspace is the TopBar's quiet Add (Storyboard 14, #260) |
| Actions beside it   | Settings: "Going to a place" row, a ghost icon Button with its name, in the TopBar (§3.1). This Intent's move on   | Same: a rare job, one level down (principles 4, 13)                                                                                                                                                                                                                                             |
| Way back            | None: Home is the top                                                                                              | Same                                                                                                                                                                                                                                                                                            |
| Decoration          | Home's wash (§3.12) behind the cards; the TopBar's Decor hairline                                                  | Same                                                                                                                                                                                                                                                                                            |
| Elevation and shade | Cards rest on the wash at Tailwind's own small shadow; the TopBar is flat                                          | Cards at `shadow-resting`, as their Storyboards (1, 14) design them (#356)                                                                                                                                                                                                                      |

### Step 2: Settings

| Part                | As built                                                                                                                                                      | As designed                                                                                                                                                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Settings page, `/settings`                                                                                                                                    | Settings' k-factory tab, `/settings?tab=k-factory` (#359)                                                                                                                                                                                                                                                   |
| First screen        | TopBar (Back, Settings), then Stages: its line and the first Stage rows. Nothing of this Intent shows                                                         | TopBar (Up, Settings, and its subtitle k-factory, #398); the Tabs, Pipeline and k-factory; the k-factory tab's Appearance, Version, Plan usage and Design, all in the first screen (#359)                                                                                                                   |
| Primary action      | None: no default action in the first screen                                                                                                                   | **Show the design language**, an outline Button in the k-factory tab's first screen ("Going to a place"), with no default Button: the job is rare (principle 4). The first time, the k-factory tab comes before it (Tabs, Storyboard 17's step 2); once the Device remembers the tab (§3.9), it opens there |
| Actions beside it   | Show the design language: "Going to a place" row, an outline Button in the Design section, the fifth section, about three screens down. This Intent's move on | The Pipeline tab (Storyboard 16) and the k-factory tab, by the "Moving between sections" row, fixed and fitting the phone, Tabs (#359); Appearance, Version and Plan usage (Storyboard 17)                                                                                                                  |
| Way back            | Back in the TopBar, to Home                                                                                                                                   | Up to Home. Picking a tab adds a history entry (§3.1), so the phone's Back returns to the tab before, then to Home                                                                                                                                                                                          |
| Decoration          | The sections rise in on the page's first draw (§3.12, ticket 246)                                                                                             | The sections rise at `reveal` on Settings' first draw only (rule 11), never again on a tab switch. A tab switch slides the underline to the picked tab at `open` and cross-fades the panel, the old out at `close` and the new in at `open` (rule 2), with no layout shift (#359)                           |
| Elevation and shade | Flat                                                                                                                                                          | Line Tabs flat on the page, the picked tab Selected (`accent` and a `foreground` underline), never raised; the rows and Buttons flat, since Settings stays the densest page (§1.5, §3.12; Storyboard 17, #356)                                                                                              |

### Step 3: the Design page

| Part                | As built                                                                                                                                                                                                                                                                   | As designed                                                                                                                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The Design page, `/settings/design`                                                                                                                                                                                                                                        | Same                                                                                                                                                                                                    |
| First screen        | TopBar (Back, Design, Settings); the sticky bar: Light and Dark, Sections; the page's line; the Filter field; the Sections index from 1.1 down, in its own scroller                                                                                                        | The same, but the Sections index flows with the page, every row whole, with no scroller of its own (§2.4, ScrollArea is for sideways overflow); the Filter shortens it (#398)                           |
| Primary action      | None: the step is choosing one of many sections                                                                                                                                                                                                                            | **A section's row** in the Sections index, in the first screen ("Going into one of many things", Item rows with a Filter, 3.11), with no default Button: one of many, and the job is rare (principle 4) |
| Actions beside it   | A section: "Going into one of many things", Item rows with a Filter once they pass a screen (3.11). This Intent's move on. Light and Dark: "Choosing a value that applies at once", two fixed, a ToggleGroup. Sections: back to the index from anywhere, an outline Button | Same                                                                                                                                                                                                    |
| Way back            | Back in the TopBar, back through history to Settings, so Back and Up agree (§3.1)                                                                                                                                                                                          | Same                                                                                                                                                                                                    |
| Decoration          | The TopBar's Decor hairline                                                                                                                                                                                                                                                | Same                                                                                                                                                                                                    |
| Elevation and shade | Flat; the Sections index a bordered card; in light, the Sections Button and the Filter field on shadcn's own `shadow-xs`, no token (#399)                                                                                                                                  | The index at `shadow-resting`, the sticky bar on `shade-band` (#356); the bar's controls and the Filter field flat, with no shadow of their own (§1.5, #399)                                            |

### Step 4: a section

| Part                | As built                                                                                                       | As designed |
| ------------------- | -------------------------------------------------------------------------------------------------------------- | ----------- |
| Place and address   | The Design page at the section's address, `/settings/design#1.1`                                               | Same        |
| First screen        | The sticky bar, then the section's heading (`1.1 Colour roles`) right under it, then its specimen              | Same        |
| Primary action      | None: the step is looking                                                                                      | Same        |
| Actions beside it   | Light and Dark, as in step 3; Sections, back to the index; the heading's link, the section's own address       | Same        |
| Way back            | Sections returns to the index; Back leaves the page in one step, since going to a section replaces the address | Same        |
| Decoration          | None of its own; each section shows the decoration it documents                                                | Same        |
| Elevation and shade | Each specimen as its section draws it                                                                          | Same        |

Each action beside the primary is checked by ADR 0047's questions: Settings and Show the design
language go to a place (a Button, never a menu); a section is one of a set that grows with the
design language (Item rows and a Filter, not a Select); Light and Dark are two fixed values that
apply at once (a ToggleGroup). No step decides nothing: steps 1 to 3 each move on by one tap, and
step 4 is the outcome.

## The moves

| From step | To step  | The Owner's action       | §1.6 rule                                                                                                                                                        | Shared element (the thread)           | As built, if it differs                         |
| --------- | -------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------- |
| 1         | 2        | Settings                 | 5, pages cross over: the page slides forward, Home out at `close` and Settings in at `open`; then 11, Settings' sections rise at `reveal` on its first draw only | The TopBar, which stays put           | Same                                            |
| 2         | 3        | Show the design language | 5, pages cross over; 10, no frame blocks                                                                                                                         | The TopBar, its title now Design      | Same                                            |
| 3         | 4        | 1.1 Colour roles         | Going to a place on a long page: glides within two screens, cross-fades past them (§3.1, ticket 266)                                                             | The sticky bar, which stays put       | Same                                            |
| 3 or 4    | the same | Light or Dark            | 6, a theme switch cross-fades in one frame, the specimens with the page; 8, a fade at `close` under reduced motion                                               | The sticky bar, its pick now Selected | The page's colours change at once, a cut (#398) |

**One thread:** the TopBar and the Design page's sticky bar stay put through every move; the
Design page's TopBar names Settings under its title, so the page says whose it is. **The outcome
lands:** the section's heading sits right under the sticky bar, and the address names it.

The Design page draws its bar and Sections index first and its three parts just after, each in
a transition of its own, so opening it is one short frame (rule 10; the walk found the whole
page in one frame at 100 to 200 ms headless). Opened at a section's address, it draws whole at
once to land there.

## The budget

| Counted from | As built | As designed                                           |
| ------------ | -------- | ----------------------------------------------------- |
| Home         | 3 taps   | 4 taps; 3 once the Device remembers the k-factory tab |

Taps from where the Owner lands to the outcome (principle 12). As designed it is a tap longer,
the k-factory tab (none once the Device remembers it, §3.9), but no step needs a scroll to find
its way on: as built, step 2's way on sits about three screens down. The walk holds the as-built
count; a tap more fails it.

## The branches

| State       | What the Owner sees, and the way on                                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | None: the design language always has its sections. A Filter that matches nothing says so in the index and keeps its field                 |
| Loading     | None to wait for: the page reads tokens in the browser, not from the Host                                                                 |
| Failed      | Nothing fails: the page asks the Host for nothing                                                                                         |
| Offline     | The Host lost (ADR 0040, ADR 0041): the page notice shows as on every page; the Design page itself still draws, since it is the app's own |
| Waiting     | A Session Waiting elsewhere shows as on every page (§3.2); nothing here waits                                                             |
| Wide screen | From 1024 px the page keeps its 672 px column, centred, and more of it shows at once, one section under another                           |

## Gaps

| Step | As built                                                                       | As designed                                                                                              | Ticket |
| ---- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------ |
| 1    | `+ Workspace` is Home's one default Button, the loudest control for a rare job | Opening a Workspace by its card, no default Button; New Workspace the TopBar's ghost Add (Storyboard 14) | #260   |
| 2    | Show the design language sits in the fifth section, about three screens down   | Settings' k-factory tab shows it in the first screen                                                     | #359   |
| 1-3  | Cards, the index and the sticky bar are flat or on Tailwind's own shadow       | Elevation and shades as Configure's Storyboards design them                                              | #356   |
| 2    | Settings' TopBar names no subtitle                                             | Settings, with k-factory under it (§3.1, principle 16)                                                   | #398   |
| 3    | The Sections index scrolls inside the page, cutting a row at its foot          | The index flows with the page; the Filter shortens it (§2.4)                                             | #398   |
| 3-4  | Light and Dark change the page's colours at once                               | A cross-fade in one frame (§1.6, rule 6)                                                                 | #398   |
| 3    | The Sections Button and the Filter field on shadcn's `shadow-xs`, no token     | Controls flat, with no shadow of their own (§1.5)                                                        | #399   |

## The walk

`e2e/storyboard-18-look-over-the-design-language.spec.ts`, through the shared walk helper
(`e2e/storyboard.ts`): Home with one Workspace, then the four steps, at a budget of 3 taps, in
WebKit at an iPhone's 390 px and in Chromium on the Pixel 7, once in light and once in dark. It
holds step 2's gap (#359) too, so the walk fails once Show the design language reaches the first
screen, and this Storyboard moves to as designed. Each step's picture goes to the test output
folder, `test-results/storyboards/<project>/18-look-over-the-design-language/`, never the repo.

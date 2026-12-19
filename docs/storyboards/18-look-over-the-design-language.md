# 18. Look over the design language as it renders

The template's worked example (ticket 284): drawn first as built, walked on a phone in light and
dark by `e2e/storyboard-18-look-over-the-design-language.spec.ts`, then as designed. Its as-built
column is what the walk holds today.

**Status:** built as designed.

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

| Part                | As built                                                                                                                                                                                           | As designed                                                                                                                                                                                                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Home page, `/`                                                                                                                                                                                     | Same                                                                                                                                                                                                                                                                                                            |
| First screen        | TopBar (k-factory, Workspaces; Settings and Add Idea icons), then Needs you, the Plan usage and Sessions tiles (ticket 839), then the Workspace cards over the Home wash, New Workspace under them | TopBar (k-factory, Workspaces; Settings and Add Idea as ghost icons, Storyboard 20), then Needs you or "Nothing needs you.", the tiles and the cards (Storyboard 1)                                                                                                                                             |
| Primary action      | None: with nothing needing the Owner, Home has no default Button, and New Workspace is an outline Button under the cards (#260)                                                                    | Going into a Workspace, its whole card ("Going into one of many things", Cards on Home, §2.4), with no default Button; only a Needs-you row's action is ever Home's default (Storyboard 1). None is this Intent's, which is rare: New Workspace is a quiet outline Button under the cards (Storyboard 14, #260) |
| Actions beside it   | Settings: "Going to a place" row, a ghost icon Button with its name, in the TopBar (§3.1). This Intent's move on                                                                                   | Same: a rare job, one level down (principles 4, 13)                                                                                                                                                                                                                                                             |
| Way back            | None: Home is the top                                                                                                                                                                              | Same                                                                                                                                                                                                                                                                                                            |
| Decoration          | Home's wash (§3.12) behind the cards; the TopBar's Decor hairline                                                                                                                                  | Same                                                                                                                                                                                                                                                                                                            |
| Elevation and shade | Cards flat on their borders, as their Storyboards (1, 14) design them                                                                                                                              | Same                                                                                                                                                                                                                                                                                                            |

### Step 2: Settings

| Part                | As built                                                                                                                                                                                                                                                                                                    | As designed |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Place and address   | Settings' k-factory tab, `/settings?tab=k-factory`                                                                                                                                                                                                                                                          | Same        |
| First screen        | TopBar (Up, Settings, and its subtitle k-factory, #398); the Tabs, Pipeline and k-factory; the k-factory tab's Appearance, Version and Design, all in the first screen even on an iPhone's 390 x 664, then Plan usage (#685)                                                                                | Same        |
| Primary action      | **Show the design language**, an outline Button in the k-factory tab's first screen ("Going to a place"), with no default Button: the job is rare (principle 4). The first time, the k-factory tab comes before it (Tabs, Storyboard 17's step 2); once the Device remembers the tab (§3.9), it opens there | Same        |
| Actions beside it   | The Pipeline tab (Storyboard 16) and the k-factory tab, by the "Moving between sections" row, fixed and fitting the phone, Tabs; Appearance, Version and Plan usage (Storyboard 17)                                                                                                                         | Same        |
| Way back            | Up to Home. Picking a tab adds a history entry (§3.1), so the phone's Back returns to the tab before, then to Home                                                                                                                                                                                          | Same        |
| Decoration          | The sections rise at `reveal` on Settings' first draw only (rule 11), never again on a tab switch. A tab switch slides the underline to the picked tab at `open` and fades the new panel in at `open` (rule 2), with no layout shift                                                                        | Same        |
| Elevation and shade | Line Tabs flat on the page, the picked tab Selected (`accent` and a `foreground` underline), never raised; the rows and Buttons flat, since Settings stays the densest page (§1.5, §3.12; Storyboard 17, #356)                                                                                              | Same        |

### Step 3: the Design page

| Part                | As built                                                                                                                                                                                                                                                                   | As designed                                                                                                                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The Design page, `/settings/design`                                                                                                                                                                                                                                        | Same                                                                                                                                                                                                    |
| First screen        | TopBar (Back, Design, Settings); the sticky bar: Light and Dark, Sections; the page's line; the Filter field; the Sections index from 1.1 down, flowing with the page                                                                                                      | The same, but the Sections index flows with the page, every row whole, with no scroller of its own (§2.4, ScrollArea is for a panel's own scroll); the Filter shortens it (#398)                        |
| Primary action      | None: the step is choosing one of many sections                                                                                                                                                                                                                            | **A section's row** in the Sections index, in the first screen ("Going into one of many things", Item rows with a Filter, 3.11), with no default Button: one of many, and the job is rare (principle 4) |
| Actions beside it   | A section: "Going into one of many things", Item rows with a Filter once they pass a screen (3.11). This Intent's move on. Light and Dark: "Choosing a value that applies at once", two fixed, a ToggleGroup. Sections: back to the index from anywhere, an outline Button | Same                                                                                                                                                                                                    |
| Way back            | Back in the TopBar, back through history to Settings, so Back and Up agree (§3.1)                                                                                                                                                                                          | Same                                                                                                                                                                                                    |
| Decoration          | The TopBar's Decor hairline                                                                                                                                                                                                                                                | Same                                                                                                                                                                                                    |
| Elevation and shade | The index flat on its border, the sticky bar on `shade-band`; the bar's controls and the Filter field flat, with no shadow of their own (§1.5, #399)                                                                                                                       | Same                                                                                                                                                                                                    |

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

| From step | To step  | The Owner's action       | §1.6 rule                                                                                                                                                                          | Shared element (the thread)           | As built, if it differs |
| --------- | -------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ----------------------- |
| 1         | 2        | Settings                 | 5, pages cross over: the page slides forward, Home out at `close` and Settings' content rising in at `reveal`; then 11, Settings' sections rise at `reveal` on its first draw only | The TopBar, which stays put           | Same                    |
| 2         | 3        | Show the design language | 5, pages cross over; 10, no frame blocks                                                                                                                                           | The TopBar, its title now Design      | Same                    |
| 3         | 4        | 1.1 Colour roles         | Going to a place on a long page: the browser's own smooth scroll (§3.1, ticket 266, issue 759)                                                                                     | The sticky bar, which stays put       | Same                    |
| 3 or 4    | the same | Light or Dark            | 6, a theme switch cross-fades in one frame, the specimens with the page; 8, a fade at `close` under reduced motion                                                                 | The sticky bar, its pick now Selected | Same                    |

**One thread:** the TopBar and the Design page's sticky bar stay put through every move; the
Design page's TopBar names Settings under its title, so the page says whose it is. **The outcome
lands:** the section's heading sits right under the sticky bar, and the address names it.

The Design page draws its bar and Sections index first and its three parts just after, each in
a transition of its own, so opening it is one short frame (rule 10; the walk found the whole
page in one frame at 100 to 200 ms headless). Opened at a section's address, it draws whole at
once to land there.

## The budget

| Counted from | As built                                              | As designed                                           |
| ------------ | ----------------------------------------------------- | ----------------------------------------------------- |
| Home         | 4 taps; 3 once the Device remembers the k-factory tab | 4 taps; 3 once the Device remembers the k-factory tab |

Taps from where the Owner lands to the outcome (principle 12). The k-factory tab costs a tap the
first time (none once the Device remembers it, §3.9), and no step needs a scroll to find its way
on. The walk holds that count; a tap more fails it.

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

None open.

## The walk

`e2e/storyboard-18-look-over-the-design-language.spec.ts`, through the shared walk helper
(`e2e/storyboard.ts`): Home with one Workspace, then Settings, its k-factory tab, the Design page
and one of its sections, at a budget of 4 taps, in WebKit at an iPhone's 390 px and in Chromium
on the Pixel 7, once in light and once in dark. Each step's picture goes to the test output
folder, `test-results/storyboards/<project>/18-look-over-the-design-language/`, never the repo.

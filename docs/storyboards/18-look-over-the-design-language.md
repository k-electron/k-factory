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

| Part                | As built                                                                                                           | As designed                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Place and address   | Home page, `/`                                                                                                     | Same                                                                                           |
| First screen        | TopBar (k-factory, Workspaces; Settings icon; `+ Workspace`), then the Workspace cards over the Home wash          | Same, with the TopBar's add as #260 draws it                                                   |
| Primary action      | `+ Workspace`, the one default Button, top right in the TopBar. Not this Intent's: Home's primary serves Intent 14 | Home's one loud control is going into a Workspace (#260); none is this Intent's, which is rare |
| Actions beside it   | Settings: "Going to a place" row, a ghost icon Button with its name, in the TopBar (§3.1). This Intent's move on   | Same: a rare job, one level down (principles 4, 13)                                            |
| Way back            | None: Home is the top                                                                                              | Same                                                                                           |
| Decoration          | Home's wash (§3.12) behind the cards; the TopBar's Decor hairline                                                  | Same                                                                                           |
| Elevation and shade | Cards rest on the wash at Tailwind's own small shadow; the TopBar is flat                                          | Cards at `shadow-resting`, as their Storyboards (1, 14) design them (#356)                     |

### Step 2: Settings

| Part                | As built                                                                                                                                                      | As designed                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Settings page, `/settings`                                                                                                                                    | Settings' k-factory tab, `/settings?tab=k-factory` (#359)                                                                     |
| First screen        | TopBar (Back, Settings), then Stages: its line and the first Stage rows. Nothing of this Intent shows                                                         | The k-factory tab's Appearance, Version, Plan usage and Design, all in the first screen (#359)                                |
| Primary action      | None: no default action in the first screen                                                                                                                   | None: the tab is a set of places to go, each its own row                                                                      |
| Actions beside it   | Show the design language: "Going to a place" row, an outline Button in the Design section, the fifth section, about three screens down. This Intent's move on | Show the design language in the first screen of the k-factory tab (#359); the tabs by the "Moving between sections" row, Tabs |
| Way back            | Back in the TopBar, to Home                                                                                                                                   | Same                                                                                                                          |
| Decoration          | The sections rise in on the page's first draw (§3.12, ticket 246)                                                                                             | Same, and the tab panel cross-fades at `open` (#359)                                                                          |
| Elevation and shade | Flat                                                                                                                                                          | As Intent 17's Storyboard designs Settings (#356)                                                                             |

### Step 3: the Design page

| Part                | As built                                                                                                                                                                                                                                                                   | As designed                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Place and address   | The Design page, `/settings/design`                                                                                                                                                                                                                                        | Same                                                                 |
| First screen        | TopBar (Back, Design, Settings); the sticky bar: Light and Dark, Sections; the page's line; the Filter field; the Sections index from 1.1 down, in its own scroller                                                                                                        | Same                                                                 |
| Primary action      | None: the step is choosing one of many sections                                                                                                                                                                                                                            | Same                                                                 |
| Actions beside it   | A section: "Going into one of many things", Item rows with a Filter once they pass a screen (3.11). This Intent's move on. Light and Dark: "Choosing a value that applies at once", two fixed, a ToggleGroup. Sections: back to the index from anywhere, an outline Button | Same                                                                 |
| Way back            | Back in the TopBar, back through history to Settings, so Back and Up agree (§3.1)                                                                                                                                                                                          | Same                                                                 |
| Decoration          | The TopBar's Decor hairline                                                                                                                                                                                                                                                | Same                                                                 |
| Elevation and shade | Flat; the Sections index a bordered card                                                                                                                                                                                                                                   | The index at `shadow-resting`, the sticky bar on `shade-band` (#356) |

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

| From step | To step | The Owner's action       | §1.6 rule                                                                                            | Shared element (the thread)      | As built, if it differs |
| --------- | ------- | ------------------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------- |
| 1         | 2       | Settings                 | 5, pages cross over: the content rises at `open`                                                     | The TopBar, which stays put      | Same                    |
| 2         | 3       | Show the design language | 5, pages cross over; 10, no frame blocks                                                             | The TopBar, its title now Design | Same                    |
| 3         | 4       | 1.1 Colour roles         | Going to a place on a long page: glides within two screens, cross-fades past them (§3.1, ticket 266) | The sticky bar, which stays put  | Same                    |

**One thread:** the TopBar and the Design page's sticky bar stay put through every move; the
Design page's TopBar names Settings under its title, so the page says whose it is. **The outcome
lands:** the section's heading sits right under the sticky bar, and the address names it.

The Design page draws its bar and Sections index first and its three parts just after, each in
a transition of its own, so opening it is one short frame (rule 10; the walk found the whole
page in one frame at 100 to 200 ms headless). Opened at a section's address, it draws whole at
once to land there.

## The budget

| Counted from | As built | As designed |
| ------------ | -------- | ----------- |
| Home         | 3 taps   | 4 taps      |

Taps from where the Owner lands to the outcome (principle 12). As designed it is a tap longer,
the k-factory tab, but no step needs a scroll to find its way on: as built, step 2's way on sits
about three screens down. The walk holds the as-built count; a tap more fails it.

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

| Step | As built                                                                       | As designed                                                 | Ticket |
| ---- | ------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------ |
| 1    | `+ Workspace` is Home's one default Button, the loudest control for a rare job | Home's loud control is going into a Workspace               | #260   |
| 2    | Show the design language sits in the fifth section, about three screens down   | Settings' k-factory tab shows it in the first screen        | #359   |
| 1-3  | Cards, the index and the sticky bar are flat or on Tailwind's own shadow       | Elevation and shades as Configure's Storyboards design them | #356   |

## The walk

`e2e/storyboard-18-look-over-the-design-language.spec.ts`, through the shared walk helper
(`e2e/storyboard.ts`): Home with one Workspace, then the four steps, at a budget of 3 taps, in
WebKit at an iPhone's 390 px and in Chromium on the Pixel 7, once in light and once in dark. It
holds step 2's gap (#359) too, so the walk fails once Show the design language reaches the first
screen, and this Storyboard moves to as designed. Each step's picture goes to the test output
folder, `test-results/storyboards/<project>/18-look-over-the-design-language/`, never the repo.

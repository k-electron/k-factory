# Design language

The concrete vocabulary of k-factory's UI: the tokens, components, patterns and words that carry
`docs/ux-principles.md`. Numbers in brackets, such as (19), are those principles. The research
behind the structure is `docs/research/design-languages.md`; what ships today and where it
drifts is `docs/research/design-language-audit.md` and `docs/research/ux-audit.md`.

It has four layers, as every mature design language does: **foundations** (tokens), **components**
(which shadcn component for which job), **patterns** (how components combine for a job) and
**voice** (the words). A change to any of them is an ADR and an edit here, in the same PR.

## 1. Foundations

### 1.1 Colour roles

Colours are named by their job, never their hue, and each job has one colour (24). Values are
Primer's (ADR 0024), defined in `web/src/index.css` for light and dark. Nothing outside
`components/ui/` names a hex or palette colour (`test/theme.test.ts`).

| Role      | Tokens                                                                                        | Means                                                                                   | Never                         |
| --------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------- |
| Neutral   | `background`, `foreground`, `card`, `popover`, `muted`, `muted-foreground`, `border`, `input` | Surfaces, text, lines                                                                   | Status                        |
| Accent    | `primary`, `ring`                                                                             | The one primary action in a view, links, keyboard focus                                 | The current or selected thing |
| Selected  | `accent` with a `foreground` border                                                           | The current Idea, the open tab, a pressed toggle                                        | Focus                         |
| Live      | `status-live` (Primer success)                                                                | A Session that is running                                                               | Done or finished              |
| Attention | `status-attention`, `status-attention-muted`                                                  | Needs the Owner soon: Waiting, a meter past its first line, GitHub trouble, Not applied | Failure                       |
| Danger    | `status-danger` (text), `destructive` (fill)                                                  | Work has failed or stopped, a meter past its last line, an action that destroys         | A warning                     |
| Done      | `status-done` (Primer done)                                                                   | A finished Ticket, a merged PR, a Finished Session                                      | Running                       |
| Flow      | `flow-*` (8)                                                                                  | Which Flow an Idea is on                                                                | Status                        |
| Terminal  | `terminal-*` (19)                                                                             | The xterm.js palette only                                                               | The rest of the UI            |

Each status colour pairs with an icon or words, and meets 3:1 for icons and 4.5:1 for text in
both Appearances (`test/contrast.test.ts`). Overlays dim the page with one `overlay` token. A part of a
page can show the other Appearance with `.light` or `.dark` on its own root, as the Design page
does (ticket 201); every token is set in the light rule, so nothing dark leaks into a `.light` part.

### 1.2 Type

| Style     | Font and size                   | For                                                                |
| --------- | ------------------------------- | ------------------------------------------------------------------ |
| Title     | Geist 18 px, semibold           | The TopBar's place name                                            |
| Heading   | Geist 16 px, medium             | A section in a page or sheet                                       |
| Body      | Geist 16 px                     | Text, inputs (16 px stops a phone zooming in)                      |
| Secondary | Geist 14 px, `muted-foreground` | Descriptions, subtitles, row details                               |
| Caption   | Geist 12 px, `muted-foreground` | Counts, times, badges; the smallest size anywhere                  |
| Code      | Monaspace Neon 13 px            | Paths, Prompts, code blocks, the terminal; from `--font-mono` only |

One code-block style everywhere. Weights are 400, 500 and 600 only.

Both fonts are preloaded, and each has a local fallback scaled to its width, ascent and descent
(`Geist Fallback`, `Monaspace Fallback`), so text drawn before a font arrives doesn't reflow when
it does (1.6, rule 3; ticket 189).

**A field the Owner types into is at least 16 px on a coarse pointer**, at any width, since a phone
zooms the page in when a smaller field takes focus (1.3: input, not width, decides touch). shadcn's
Input and Textarea are Body at every width, and no field sets a smaller size of its own on touch
(`test/fields.test.ts`). A code field the Owner types into, such as a Prompt, is Monaspace Neon:
16 px on a coarse pointer and the Code style's 13 px on a fine one (`text-code`).

### 1.3 Space, density and layout

- **Scale:** 4 px steps. Inside a control 4 px; between related items 8 px; the page's edge on a
  phone 12 px, in a sheet 16 px; between sections 20 px (25).
- **Density:** Primer's: compact rows, no decorative padding. A row is at least the target size.
- **Layout:** one column on a phone; from 768 px, Home's cards go to two columns and the
  Pipeline's lines run side by side; from 1024 px, the Pipeline panel sits beside a Session.
  Safe areas are always respected.
- **Input, not width, decides touch:** a coarse pointer gets touch sizes and the terminal's key
  rows at any width; a fine pointer gets desktop sizes and keyboard shortcuts (5, 19).

### 1.4 Size

| Name    | Coarse pointer | Fine pointer | For                                                                         |
| ------- | -------------- | ------------ | --------------------------------------------------------------------------- |
| Target  | 44 px          | 36 px        | Every control the Owner taps: buttons, chips, rows, inputs, tabs            |
| Dense   | 32 px          | 28 px        | Secondary controls inside a row that is itself a target; never the only way |
| Minimum | 24 px          | 24 px        | The floor, with spacing to the next target (WCAG 2.5.8)                     |

### 1.5 Shape and elevation

- **Radius:** 6 px inside controls, 8 px for controls and chips, 10 px for cards, notices and
  sheets, full for dots, pills and counts. Nothing else.
- **Elevation:** the page is flat and borders separate it. Only what floats above the page gets a
  shadow: sheets, dialogs, popovers, menus and a chip being dragged.

### 1.6 Motion

| Token   | Duration and easing          | For                                                                                   |
| ------- | ---------------------------- | ------------------------------------------------------------------------------------- |
| `open`  | 300 ms, Primer's enter curve | Anything appearing: sheets, dialogs, popovers, menus, a Select's list, the Move slide |
| `close` | 200 ms, Primer's exit curve  | Anything leaving                                                                      |
| `hover` | 100 ms                       | Hover and press feedback                                                              |

Behaviour timings (the 300 ms hold before a drag) are named constants, not motion tokens.

**The Owner's rule: every transition and movement has to be smooth, without exception** (principle 27, ADR 0029).
It is a hard rule: a change that jumps is a bug. On an iPhone, smooth means 60 frames a second.

1. **Only `transform` and `opacity` move.** Colour may change on hover and state. No other
   property animates, and no `transition-all`. A Collapsible's height is the one exception, at
   `close` or less, once checked on an iPhone.
2. **The tokens above, and nothing else.** Library defaults are mapped onto them. An exit is
   shorter than its entrance.
3. **Nothing shifts.** Space is kept for what will arrive: a skeleton the size of the content, a
   notice that overlays rather than pushes, a key row that keeps its height when hidden. An action
   causes no layout shift at all, a stricter bar than the web's 0.1 for a whole page.
4. **Lists glide.** An item fades in or out, and every item that moved, neighbours included, slides
   from where it was (FLIP, by transform).
5. **Pages and views cross over.** A page change, a view change (Reading view and Terminal view)
   and a Move that opens a Session run as one View Transition: Forward slides one way, Back the
   other, and a shared element (the TopBar, the Idea's chip and the Session's title) stays put.
   Where the browser animates a swipe back itself, the app doesn't animate again. The pages slide
   3rem and fade through, the outgoing one at `close` and the incoming at `open`; the phone's
   Back and every step up towards Home (the TopBar's Up included) go back, everything else
   forward. A sheet or pane over a page is no page change. The first load shows the TopBar at
   once and cross-fades from it to the page (rule 9).
6. **A theme switch cross-fades in one frame**, page and terminal together.
7. **A drag follows the finger** by transform. The lift, the drop into its slot and a cancelled
   drag's return all animate. A dropped item never reappears where it came from.
8. **Reduced motion fades.** Under `prefers-reduced-motion`, slides, scales and FLIPs become a
   cross-fade at `close`, on Primer's curves. Nothing goes to zero, because a cut is a jump. What
   changes in place keeps the `hover` timing: a control's colour, a Switch's thumb, a chevron
   turning. Nothing crosses the screen. A Spinner pulses instead of spinning. Motion is never the
   only sign that something changed.
9. **Loading leads into content.** Its space is kept from the start. A Skeleton the size of the
   content shows after 1 s (3.3), and the content fades in at `open`.
10. **No jank.** Nothing blocks the main thread for more than 50 ms while something moves, and the
    Owner never waits for an animation to finish. Headless runs are noisier than a phone, so e2e
    records the longest block and fails past 100 ms; a real phone is held to 50.

Checked by: a source scan that bans the properties and classes above; e2e that measures layout
shift around each action (under 0.001), records which properties animate, checks that every
animation under reduced motion is an opacity fade longer than 0 ms, and flags long animation
frames. These run in Chromium only. What only an iPhone can show is listed in
`docs/research/motion-audit.md` §5, for the first real run.

### 1.7 Icons

lucide, 16 px, or 14 px in a chip. One icon means one thing, and one thing has one icon (10):

| Thing                            | Icon                                               |
| -------------------------------- | -------------------------------------------------- |
| Waiting / Bell                   | `MessageCircleQuestion` / `BellRing`               |
| Running / Finished               | filled dot / ringed dot                            |
| Waits on an Issue                | `Lock`                                             |
| Not synced yet / Not applied     | `CloudUpload` / `TriangleAlert`                    |
| GitHub read / trouble / local    | `CloudCheck` / `CloudAlert` / `HardDrive`          |
| Host unreachable                 | `ServerOff`                                        |
| Ticket done / open               | `CircleCheck` / `CircleDashed`                     |
| Carry on                         | `RotateCcw`                                        |
| Recover / Save to a branch       | `LifeBuoy` / `GitBranch`                           |
| Terminal view / Reading view     | `SquareTerminal` / `BookOpen`                      |
| Start Session / Close Session    | `Play` / `Square`                                  |
| Settings / Workspace settings    | `Settings` / `SlidersHorizontal`                   |
| Context fill / Plan usage        | `Gauge` / `ChartNoAxesColumn`                      |
| Skills setup                     | `WandSparkles`                                     |
| A folder on the Host             | `Folder`                                           |
| A page's Sections index          | `ListTree`                                         |
| Add / Delete / Up / Close / More | `Plus` / `Trash2` / `ArrowLeft` / `X` / `Ellipsis` |

An icon alone is allowed only for Up, Close, Add, Settings, Workspace settings and More; every
other control carries a word. The one exception is the compact plan meter on a Session's TopBar,
its icon and number beside context fill, with its words in its accessible name and a tap away
(3.2, ADR 0039).

## 2. Components: which one for which job

Pick by the job (2), then check the phone note. A hand-built component is allowed only where no
shadcn component carries the meaning (the Metro line, the chip, the Meter, the TopBar, the status
line), and it follows shadcn's style and these tokens.

**From intent to UI (ADR 0047).** Every control starts from what the Owner is trying to do,
never from what is on screen now. Answer in order: what the Owner is doing (going somewhere,
looking, choosing, acting, entering text); how many options or actions there are, and whether
the set is fixed or can grow; how often it comes up; what a mistake costs. Then take the row
below, and the section it names for the detail. A set **can grow** when its members come from the
Owner's settings (Stages, Routes), from data (Workspaces, Ideas, Sessions, folders,
conversations) or from the product as it gains features (Flows: Decide came later); judge it at
three times today's count. A set is
**fixed** only when the product closes it (the Appearances, the Reading and Terminal views).

| The Owner is                                 | The set                          | Use                                                                                    | Not                                                          |
| -------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Going to a place                             |                                  | Page (2.1, 3.1)                                                                        | A sheet or Dialog                                            |
| Looking at one thing and acting on it        |                                  | Sheet over its list (2.1)                                                              | A page; a Dialog                                             |
| Creating something small                     | One to three fields              | Dialog, or an inline form under its list (3.5, 3.8)                                    | A sheet; steps                                               |
| Editing what exists                          |                                  | Inline, saving on its own (3.5)                                                        | A Dialog; an Edit button; Save                               |
| Seeing the detail behind a value             |                                  | Popover, by tap (2.1)                                                                  | Hover; a Dialog                                              |
| Doing what can't be undone                   |                                  | AlertDialog naming the item, opened by an outline Button (2.3, 3.4)                    | A default Button to open it, or one beside frequent controls |
| Doing what the view is for                   | One action                       | Button, default, in the first screen on a phone (3.4)                                  | In a menu; below the fold; a gesture only (20)               |
| Doing one thing to one of several objects    | Two or three, fixed              | A Button each, the likely one default                                                  |                                                              |
|                                              | Four or more, or can grow        | Select of the objects, on the likely one, and one default Button for the verb (2.3)    | A Button per object                                          |
|                                              | Past about ten                   | Combobox and one default Button (2.3)                                                  | A Select the Owner scrolls                                   |
| Doing other things to one thing              | One or two                       | Outline or ghost Buttons beside the primary                                            |                                                              |
|                                              | Three or more, or can grow       | More: a DropdownMenu (2.1)                                                             | A row of Buttons; the primary in the menu                    |
| Choosing a value that applies at once        | Two to four, fixed, short labels | ToggleGroup (2.3)                                                                      |                                                              |
|                                              | Two to five, each needing a line | RadioGroup (2.3)                                                                       |                                                              |
|                                              | More, or can grow                | Select; past about ten, Combobox (2.3)                                                 | Buttons; a RadioGroup                                        |
|                                              | On or off                        | Switch (2.3)                                                                           | A Checkbox outside a form                                    |
| Moving between sections of different content | Fixed, fits the phone's width    | Tabs (2.3)                                                                             |                                                              |
|                                              | Can outgrow the width            | Tabs that scroll sideways, the open one in view; what needs the Owner still shows (17) | Tabs that wrap or shorten their words                        |
| Going into one of many things                | Can grow                         | Item rows, or Cards on Home (2.4); a filter once they pass a screen (3.11)             | A Select to navigate; a Button per thing                     |
| Marking several of a set                     | Can grow                         | Checkbox rows (2.3)                                                                    | A ToggleGroup                                                |
| Picking a folder on the Host                 | Can grow, nested                 | Breadcrumb and rows (3.11)                                                             | Typing a path                                                |

The rules behind the rows:

- **One verb, one Button.** Buttons that differ only in what they act on are one action. Two or
  three in a fixed set may show side by side; past that, or where the set can grow, a choosing
  control picks the object and one Button does the verb, naming the result as every button does
  (`Start Grill`, section 4).
- **The primary action is never hidden** (3.4): not in a menu, not below the first screen on a
  phone, not only behind a gesture. At most three actions show together, the primary and two
  others; the rest go under More.
- **A control fits its set as it grows.** Pick it for the set's largest likely size; a Select
  opens on the likely option, so the common case stays one tap (12).
- **Group by job, order by use** (25): what belongs to one decision sits together under one
  label; the most frequent comes first and in the thumb's reach (19); what destroys sits apart at
  the foot (3.7).
- **No step that decides nothing:** a picker with one option is just its action; an empty set is
  an Empty with the action that fills it (2.2); what undoes isn't confirmed (9); an edit doesn't
  open a Dialog (3.5).
- **Check it on a phone** with the set at three times its size: the place's own content and its
  primary action stay in the first screen (5, 1.3).

**Worked example: starting an Idea.** An Idea in the Idea queue is started on a Flow from its
sheet. The job is steer: daily, often on a phone, and a Move back undoes it. The Owner does one
thing (start) to one of several objects (the Flows): eight with the defaults, and a set that
grows with the product, as Decide did. The guide's row is a Select of
the Flows, each with its dot, name and its line on when to pick it (edited in Settings), opening on Grill (the main Flow), and one default Button that names the result,
`Start Grill`, changing with the choice. The common case stays one tap; another Flow is two more.
Not a Button per Flow: at the 44 px target, eight Buttons and their gaps take 408 px, about half
a phone's screen, push the Idea's title and notes out of the first screen, make every Flow look
like the primary action, and need one more Button for each new Flow. The same job looks the same
everywhere (25): Add decision picks its Flow the same way.

### 2.1 Places: where content opens

| Component                       | Use when                                                                                                   | Not when                                                | Phone                                                                                                                         |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Page (a layout with the TopBar) | A place in the hierarchy (Home, a Workspace, a Session, Settings)                                          | A detail of something on the current page               | Full screen, TopBar with Up                                                                                                   |
| Sheet                           | The detail of one thing and its actions, over its list: an Idea, Workspace settings, a Stage's editor      | A short question, or something new being created        | A Drawer from the bottom (swipe down or Close to dismiss); a Sheet from the right on a wide screen. In the URL. Never stacked |
| Dialog                          | Creating something small (one to three fields) that doesn't exist yet                                      | Detail of an existing thing; anything long              | Centred, the keyboard pushes it up; one that holds the folder picker fills the screen (3.11)                                  |
| AlertDialog                     | A choice that can't be undone, or must be made before going on                                             | Anything undoable (9)                                   | Names the item and the consequence                                                                                            |
| Popover                         | The detail behind a glanceable value (a meter, a count)                                                    | Actions beyond one link; anything the Owner must act on | Opens by tap, never by hover                                                                                                  |
| Tooltip                         | The name of an icon button on a fine pointer                                                               | Anything the Owner needs to know                        | Absent: it never carries meaning                                                                                              |
| DropdownMenu                    | Three or more secondary actions on one thing                                                               | One or two actions; the primary action                  | A list of 44 px rows                                                                                                          |
| HoverCard, ContextMenu, Command | Not used: no hover or right-click on a phone, a long-press is a drag; Command only inside a Combobox (2.3) |                                                         |                                                                                                                               |

### 2.2 Status and feedback

| Component          | Use when                                                                                                                                                                                      | Not when                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Badge              | A short label or count on a thing: Missing, a Waiting count, a Session state                                                                                                                  | Anything interactive; long text                                                       |
| Alert (notice)     | A state that lasts and that the Owner should act on: Exited, Host lost, Waits on, Limited                                                                                                     | The result of a single action; ambient status. `role="status"` unless work is failing |
| Callout            | A failed action: attached to its control, floating over the page, until fixed or dismissed (3.10)                                                                                             | A lasting state; anything the Owner didn't just do                                    |
| Meter (hand-built) | A level against a limit: context fill, plan usage. `Meter` draws as Progress does, with `role="meter"` and its lines passed in; `MeterPopover` puts it in a TopBar with its detail a tap away | Progress of a task                                                                    |
| Progress           | A task with a known end, longer than 10 s: an Update                                                                                                                                          | A level; an unknown wait                                                              |
| Spinner            | An unknown wait of 1 to 10 s, in place of the result or inside the busy button                                                                                                                | Under 1 s; a whole page whose layout is known                                         |
| Skeleton           | A page or list whose layout is known, loading for 1 to 10 s: the board, the Reading view                                                                                                      | A single control                                                                      |
| Empty              | A list or page with nothing in it yet: says why and offers the action that fills it                                                                                                           | An error or an outage (6)                                                             |
| Toast (Sonner)     | Not used. Results show beside their control, lasting states in the page (18)                                                                                                                  |                                                                                       |

### 2.3 Choosing and acting

| Component                    | Use when                                                                                                                        | Not when                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Button, default              | The one primary action in a view (Add Idea, Start Session, Carry on)                                                            | A second action in the same view                             |
| Button, outline or secondary | Other actions (Go to latest over the Reading view)                                                                              |                                                              |
| Button, ghost                | Icon or dense actions inside a row                                                                                              | The only way to do something important                       |
| Button, destructive          | Only the confirm inside an AlertDialog that destroys                                                                            | The button that opens that dialog (outline with danger text) |
| ToggleGroup                  | Two to four options that show the same thing differently, or a setting whose labels say enough: Reading or Terminal, Appearance | Switching between different content                          |
| Tabs                         | Sibling sections of different content in one place, in the URL: the Flows of a Pipeline                                         | A setting                                                    |
| RadioGroup                   | Two to five options that each need a line of explanation: a Session policy                                                      | Many options                                                 |
| Select                       | One of four or more, or of a set that can grow; where space is short: the Stage picker, an Override                             | Two or three fixed options, which show (22); past about ten  |
| Combobox (Popover, Command)  | One of a set that can pass about ten: a Select's trigger, its list filtered as the Owner types                                  | About ten or fewer, which a Select shows                     |
| Switch                       | An on/off setting that applies at once                                                                                          | Inside a form with a Save                                    |
| Checkbox                     | Marking items in a list, or an option in a form that is saved together                                                          | A setting that applies at once                               |
| Collapsible                  | A section the Owner folds away and the device remembers: Done, a turn's tools                                                   | More than two levels (13)                                    |

### 2.4 Collections and input

| Component              | Use when                                                                         | Not when                                                  |
| ---------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Card                   | A top-level thing the Owner goes into, in a grid: a Workspace on Home            | Grouping a settings section (use space and a heading, 25) |
| Item (row)             | A member of a list: History, Tickets, Stages, Routes, a Session                  |                                                           |
| Separator              | Between sections where space alone isn't enough                                  | Decoration                                                |
| Breadcrumb             | The folder shown in the folder picker, each folder above it a tap back up (3.11) | Places in the app, which the TopBar's Up reaches (3.1)    |
| ScrollArea             | Sideways overflow: Metro lines on a wide screen                                  | Vertical page scroll, which the page does                 |
| Table                  | Not used: it doesn't fit a phone                                                 |                                                           |
| Field, Input, Textarea | Every text entry: a label above, a description below, the error under the field  | Placeholder as the only label                             |
| Compose field          | A message to a Session under the Reading view; Send beside it, Enter a new line  | Other text entry: only here does the place stand as label |

## 3. Patterns

### 3.1 Navigation and wayfinding (10, 11, 16)

- **Addresses.** `/` Home; `/w/:id` a Workspace, `?flow=` its tab; `/w/:id/i/:idea` an Idea's
  sheet over its board, `/w/:id/i/:idea/recover` its Recover pane, `/w/:id/i/:idea/recover/:conversation` one of its past conversations, read only (ticket 267); `/w/:id/settings` Workspace settings; `/s/:id` a Session, `?view=reading`
  or `terminal`; `/settings` Settings, `/settings/stages/:stage` a Stage's editor, `/settings/design` the Design
  page, which shows this language as the app draws it, by these section numbers (ticket 201), and
  `/settings/design#3.10` one section of it (ticket 266). Opening a
  sheet, tab or view adds a history entry; closing a sheet by its own control goes back, so it leaves
  nothing behind (ADR 0044).
- **Up and Back.** The TopBar's arrow goes up to the parent place. Where the parent is the
  previous history entry it goes back, so Back and Up agree and history doesn't grow. The phone's
  Back always undoes the last step.
- **TopBar.** Up, the place's name, its subtitle (what it belongs to), and on the right its
  meters and at most two icon actions. The page title is `(n) Place · k-factory`, where n counts what
  needs the Owner.
- **Sections of a long page.** A page the Owner comes to for one of many sections (the Design
  page) gives each section an address by its number, and its heading links to it. A Sections index
  of rows opens the page, each a link, under its part, with a filter (2, "Going into one of many
  things"; 3.11); the page's sticky bar has a Sections link back to it. Going to a section
  replaces the address, so Back and Up still leave the page in one step; it lands where the page's
  content starts, gliding within two screens and cross-fading past them (1.6). Never a Select.
- **Reach.** Settings opens from Home's TopBar; a Workspace's settings from its own. A rare job
  sits one level down, never off the phone (4).

### 3.2 Status and notices (17, 18, 24)

| Information                  | Lifetime                                                               | Attention                                                                        | Carried by                                                                                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session Waiting or Bell      | Until answered or seen                                                 | Glanceable, rolled up                                                            | Icon on the chip; a count on the Flow tab, Workspace card and Home; page title; for Waiting, an Alert over the Reading view with Answer in terminal              |
| Session running              | While it runs                                                          | Ambient                                                                          | Live dot beside the chip's title                                                                                                                                 |
| Session Exited or Stopped    | Until carried on or closed                                             | Ambient on the chip; a notice on its page                                        | One Alert with Carry on and Close                                                                                                                                |
| Terminal reconnecting        | Seconds                                                                | Ambient                                                                          | Badge with a Spinner                                                                                                                                             |
| New turns while reading back | Until the Owner reaches the end                                        | Glanceable                                                                       | Go to latest's accent dot, soft glow and name ("Go to latest, new turns below"); one polite status, "New turns below" (3.8)                                      |
| Host unreachable             | While it lasts, after a second's grace                                 | Notice, not dismissible; outranks every other notice                             | Alert (attention) under the TopBar, with the data's age, announced by one status region; with nothing loaded, Retry (ADR 0040)                                   |
| GitHub read status           | While it lasts                                                         | Ambient; attention on trouble                                                    | Status line (a muted row with an icon, `role="status"`) under the TopBar                                                                                         |
| A failed action              | Until fixed or dismissed                                               | Situational, at the control (3.10)                                               | Callout, input kept                                                                                                                                              |
| An action that worked        | None                                                                   | None                                                                             | The result itself                                                                                                                                                |
| An irreversible choice       | A moment                                                               | Blocking                                                                         | AlertDialog naming the item                                                                                                                                      |
| Context fill, per Session    | Each turn                                                              | Ambient; attention ("Filling up") from 15%, danger ("Start fresh soon") from 25% | Meter in the Session's TopBar and its row in the Idea sheet; on the chip from 15%; beside a Route that continues the Session, where it decides Continue or Fresh |
| Plan usage, account-wide     | Each turn                                                              | Ambient; attention from 75%, danger from 90%; a notice when a Session is limited | Meter on the Home and Workspace TopBars; on the Session page in the context meter's popover, and in its TopBar from 75%; Settings                                |
| A failed Update              | Until the next good one                                                | Notice on Home                                                                   | Alert                                                                                                                                                            |
| An offer to set something up | Until done or dismissed; a dismissal is kept per Workspace on the Host | Notice at the lowest urgency: any other notice outranks it, and it never blocks  | Alert (`role="status"`) with one primary action and Not now; the same action stays in the place's settings sheet                                                 |
| Moves, Sessions, endings     | For good                                                               | On request                                                                       | History in the Idea sheet                                                                                                                                        |

One page notice shows at a time; the most urgent wins and the rest wait. Host unreachable
outranks them all, on every page. On the Session page, its own end (Exited, Stopped, a lost
conversation) outranks Waiting's notice over the Reading view, which outranks Limited, since
Waiting needs the Owner and Limited goes by itself. A failed action's Callout floats at its
control and doesn't count against that, and neither does Go to latest (3.8). Context fill is
the share of the model's whole window (`total_input_tokens` over `context_window_size`), the
same for every model. Plan usage's words
are "Nearing the limit" from 75% and "Limit soon" from 90%; on the Session's TopBar, beside
context fill, it shows short, as its icon and number, the stated exception to 1.7's rule (ADR
0039). The Limited notice ("Limited until 14:20") is in the attention colour, since work waits
rather than fails, and goes by itself once the reset time passes. An offer to set something up
is drawn in the neutral colours, since it needs nothing from the Owner soon (1.1). Ambient
notices use `role="status"`; only failing work uses `role="alert"`.

A notice that arrives after a page has drawn slides in over the top of the content rather than
pushing it down (1.6, rule 3), and only fades as it goes. While the Host can't be reached, the
page's own notice, Waiting's over the Reading view included, fades away and comes back once the
Host answers. On the Session page this also keeps the terminal, and so the Session, the same
size. Meanwhile each action that needs the Host waits for it and says so in its own box (3.3).

### 3.3 States (6)

Every list, page and panel specifies:

- **First run:** what the place is for and the one action that starts it (Home: add a Workspace).
- **Empty:** why it is empty and what fills it (an empty Idea queue offers Add Idea).
- **Loading:** a Skeleton where the layout is known, a Spinner in place otherwise; nothing under
  1 s.
- **Partly loaded or offline:** what is shown stays, marked with its age; actions that need the
  Host say so beside them. While the Host notice shows, each is off and keeps its words, which
  rise a little as "Waits for the Host" fades in under them inside its own box; an icon button's
  icon becomes `ServerOff`, and beside a field the line sits at the field's end; a field or
  choice that saves on its own says it at the end of its label's row (3.4, ADR 0041).
- **Failed:** what happened, in plain words, and the next step (Retry, or where to look).
- **Finished:** the result and what comes next (an Exited Session offers Carry on; a Done Idea
  offers a Move back).

### 3.4 Actions, confirmation and undo (9, 21)

- One default Button per view: the action the view is for.
- An undoable action happens at once and shows its result. Optimistic only where the result can
  be rolled back on failure, and the rollback shows a Callout (3.10).
- A confirmation names the item in its title (`Delete “Dark mode”?`), says the consequence, and
  labels its buttons with what they do (`Delete Idea`, `Keep it`). It stays open until the
  request lands and shows a failure inside it.
- A busy control is disabled and shows a Spinner after 1 s; what the Owner typed stays.
- A control whose action needs the Host is off while the Host can't be reached, and says it
  waits for the Host (3.3); it is never left to fail. What only the Device does stays live.

### 3.5 Forms and saving (8, 21)

- Editing an existing thing saves on its own: text on blur or Enter, choices on change. No Save
  buttons, so every edit behaves the same. A failure keeps the text and shows a Callout on the
  field (3.10).
- Creating a new thing is a Dialog or an inline form with one default Button; it clears only
  once the thing exists.
- A text field that is being typed into is a draft: the device keeps it until it is saved or
  sent.

### 3.6 Direct manipulation and gestures (20, 23)

- **Drag** is how an Idea Moves. A touch holds for 300 ms (a buzz says it lifted), the chip rides
  above the finger and says what the drop will do, reachable Stops light in the Flow's colour and
  the rest dim. Dropping where nothing happens puts it back. The lift, the drop into its slot and
  the return all animate, and the chip never reappears where it came from (1.6, rule 7).
- **Every drag has a tap:** the Idea sheet's Routes and Stage picker do the same Move.
- **A Move that opens a Session takes the Owner to it**, wherever it started, because sending its
  Prompt is the Owner's next step (2). Back returns to where the Move began.
- **Long-press** means drag, nothing else. **Swipe** scrolls, and closes a bottom sheet
  downwards. **The phone's Back gesture** is history Back.
- **Keyboard** on a fine pointer: shortcuts for the frequent jobs, listed in Settings, always
  with a visible control too.

### 3.7 Agent transparency (3, 7)

| Question           | Answered by                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is it doing?  | The chip's state, the Session's TopBar and its live view                                                                                            |
| What does it need? | Waiting or Bell, and its question at the top of the Reading view                                                                                    |
| What did it do?    | The latest reply on the Idea sheet, the Reading view, History, Tickets, the branch and PR                                                           |
| How do I step in?  | Close Session, Carry on and a Move back: on the Session page and the Idea sheet's Session row; Recover at the foot of the Idea sheet, beside Delete |

### 3.8 Collections

- Ideas show in their order; Stops count their Ideas; Done folds away and the device remembers.
- A Workspace card shows what needs the Owner first, then its counts.
- A create action sits under its list, in the thumb's reach (19).
- A long list read back from its end (the Reading view's turns) loads its older part a page at
  a time as the Owner scrolls within a screen of it, into a slot of fixed height at the top: a
  Spinner there after 1 s, or what failed and Try again. What the Owner is reading stays where
  it is as a page lands above (1.6, rule 3), kept by the app, not the browser, which an iPhone
  doesn't do.
- Such a list grows live at its end (the Reading view as Claude Code writes). At the end, within
  about a line (24 px), the view follows: each new item fades in and the list glides up to show
  it by transform at `open` (1.6, rules 1 and 4). A glide already running retargets rather than
  restarts, and an item that grows makes one glide per frame. Under reduced motion the move is a
  cross-fade at `close` (rule 8). Anywhere else what the Owner is reading stays put: it never
  pulls the Owner back down (ADR 0045).
- Away from the end, **Go to latest** floats at the bottom right over the list, 12 px in and
  above the line over the field, pushing nothing (rule 3; principle 19): an outline Button, a
  pill at target size, with `ArrowDown` and its words (1.7). It shows once the end is more than
  half a screen away, or once something new lands below while the Owner is away from the end,
  and then carries an accent dot and glow (3.2). It rises a few pixels as it fades in at `open`
  and fades out at `close`. A tap glides to the latest turn when it is within two screens and
  cross-fades past that (out at `close`, in at `open`), and the view follows again. A Send that
  works does the same, so the Owner's message lands in view.
- A fold the Owner opens or closes keeps its line under the thumb and grows or shrinks
  downwards (rule 3); where the end comes up to meet a closing fold, the list glides there.
- The list's foot always keeps room for the line over the Compose field (ADR 0035), so it never
  covers the last words and nothing moves as it comes and goes (rule 3).
- The Reading view reads as a conversation (ADR 0045): the Owner's messages sit on the right,
  at most 85% wide, in a bubble (radius 10 px) tinted with a gradient of `primary` mixed into
  `background`, 8% at one corner and 14% at the other, under a hairline of `primary` at 30%; its
  words are `foreground` and its links `primary` drawn 20% towards `foreground`, so both reach
  4.5:1 on either tint. Claude's items sit on the left at full width, folds neutral. Turns are
  20 px apart with no rule, items 8 px apart, and each new item rises 8 px as it fades in at
  `open` (only fading under reduced motion).

### 3.9 Continuity (15)

Each device remembers, per place: the Flow tab, what is folded, and drafts. The URL carries the
rest, so a link opens the same place on any device.

The Reading or Terminal view is the exception: one choice for all of a device's Sessions, the
last one the Owner tapped. Before any, a phone opens the Reading view and a wider screen the
terminal. A Session that has just opened with its Prompt typed in and unsent opens in the
terminal, where the Prompt is, without changing the choice (#146, ADR 0034).

**Where it lives.** The Owner allowed it: browser local storage may be used, within reason, for all of these convenience features that need temporary storage.

- State that is one device's own, for convenience, and can be lost without harm lives in the
  browser's localStorage: Compose drafts per Session, the Add Idea draft per Workspace until
  the Idea exists, which Done stops are open per Workspace and Flow, the last view, a scroll
  place, a notice dismissed on this device. Anything durable or shared between devices stays on the Host or
  GitHub (a Workspace's dismissed offer, 3.2, is on the Host).
- Every key starts `k-factory.`, and every value is stored with the version of its format;
  a new version still reads the old one, so nothing the Owner chose is lost to an update.
- Each value has a size bound (`DEVICE_VALUE_MAX_CHARS`; drafts have their own,
  `COMPOSE_DRAFT_MAX_CHARS` and `IDEA_DRAFT_MAX_CHARS`). Past it the value is kept for the page only, never left stale.
- A value goes when what it belongs to goes: a Session's draft and Smart typing choice once
  the Session is gone, a Workspace's Idea draft and open Done stops once the Workspace (or that
  Flow) is gone, whatever page is open. A draft also goes once it is sent or saved.
- Never a secret: no token, password or key goes in browser storage.
- All of it goes through `web/src/deviceStorage.ts`. The Appearance is the one bare key, read
  before the app loads (ADR 0024).

### 3.10 Situational feedback and page notices (1, 17, 18)

Feedback is one of two kinds, and each has a look of its own, so the Owner tells them apart at a
glance.

- **Situational feedback** is about one action the Owner just took: a failed Move, save, Close or
  delete. It is a **Callout**: shadcn's Popover, opened by the app and anchored to the control it is
  about, with a pointer to it. It is drawn in the destructive tint, with a `CircleAlert` icon and
  an × labelled "Dismiss", raised at the popover's elevation (1.5). It floats over the page and
  pushes nothing. It opens below its control, or above it when there is no room. It never takes
  focus, so typing goes on, and its text is a `role="alert"` live region. It goes away when the
  Owner retries and it works, edits the field it is about, or presses × or Escape. A tap elsewhere
  leaves it, so the reason stays while the Owner reaches for the keyboard. What was typed stays
  (8). Where no single control was used, as with a drag on the board, it anchors to the thing
  that moved.
- **Page notices** are about a state that lasts: Host unreachable, Missing, Exited or Stopped, a
  failed Update, an offer to set something up. Each is a flat Alert band under the TopBar (3.2),
  with no pointer and no ×, except where the row says it can be dismissed.
- **A failed read of one card's own data** (Settings' Version card, when the version can't be
  read) is neither: nobody acted, and it lasts only as long as that card. It shows inside the card
  as a status Alert that says what happened and what to do, with no ×.

Motion: a Callout enters at `open`, rising a few pixels from its control as it fades in, and leaves
at `close` with a fade; under reduced motion it only fades (1.6). A page notice that arrives after
the page has drawn slides in over the content (3.2).

### 3.11 Picking a folder on the Host (5, 19, 22)

A new Workspace's folder is picked, not typed (ticket 7, ADR 0042).

- **Only under Home.** The picker shows folders under the Owner's home folder on the Host and
  nothing above it. Hidden folders and files aren't shown. Home itself can't be picked.
- **One folder at a time.** A Breadcrumb names the folder shown, from Home, and each folder in it
  is a tap back up. Under it, that folder's folders are rows (1.4's target size, with the
  `Folder` icon): a tap goes in. A folder that already has a Workspace carries its name.
- **The folder shown is the one picked.** Create acts on it, and the Name field's placeholder is
  its name until the Owner types one.
- **It opens where the next one likely is:** the folder that holds the newest Workspace, or Home.
- **A filter** above the rows, its label beside it, narrows them as the Owner types; nothing in
  the dialog takes the focus by itself, so a phone's keyboard stays down.
- **Its states:** an empty folder says "No folders in name." A listing that takes over 1 s
  shows a Spinner where the rows go. A failed read says what happened in a status Alert where the
  rows go, with Retry (3.3).
- **Space and motion:** the rows have a fixed region, so moving between folders shifts nothing
  (1.6, rule 3); each new listing fades in at `open` (rule 9). On a phone the dialog fills the
  screen and the rows take what is left of it.

## 4. Voice and tone (28)

- **Words:** `GLOSSARY.md` is the vocabulary. Never "terminal" for a Session, "restart" for Carry
  on, "ended" for Exited, Stopped or Closed, or "Mac" for the Host.
- **Buttons:** a verb, up to four words, naming the result: `Start Session`, `Carry on`,
  `Delete Idea`. One word is enough where the verb alone names it, as `Retry` does for a read
  that failed (3.3). Never "OK", "Submit" or "Yes".
- **Case and punctuation:** sentence case, with glossary nouns capitalised. Labels, status lines
  and titles have no full stop; sentences do.
- **The Owner is "you"**; k-factory doesn't say "we" or "I".
- **Errors:** what happened, then what to do: "Couldn't save the title. The Host can't be
  reached; it's kept here until you try again." No codes, no blame, no exclamation marks.
- **Empty states:** what goes here and how to add it.
- **Time:** relative within a day ("3 min ago"), then the date and time; reset times as clock
  times ("until 14:20").
- **Numbers:** percentages as whole numbers; counts as digits.
- **Tone:** calm and direct when all is well, plainer still when something fails. No humour in an
  error.

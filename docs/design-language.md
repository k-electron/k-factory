# Design language

The concrete vocabulary of k-factory's UI: the tokens, components, patterns and words that carry
`docs/ux-principles.md`. Numbers in brackets, such as (19), are those principles. The research
behind the structure is `docs/research/design-languages.md`; what ships today and where it
drifts is `docs/research/design-language-audit.md` and `docs/research/ux-audit.md`.

It has four layers, as every mature design language does: **foundations** (tokens), **components**
(which shadcn component for which job), **patterns** (how components combine for a job) and
**voice** (the words). A change to any of them is an ADR and an edit here, in the same PR.

**The way through comes first** (ADR 0048). Before a component, pattern or surface here is picked
for a screen, the Intent the screen serves has a Storyboard in
[`docs/storyboards/`](storyboards/README.md): its steps on a phone, each step's one primary action,
the move from each step to the next and its tap budget. Then §2 picks the component for each
action on a step, §3 the pattern it sits in, and §1 and §3.12 its tokens, motion, decoration,
elevation and shade. A screen that no Storyboard draws gets its Intent first.

## 1. Foundations

### 1.1 Colour roles

Colours are named by their job, never their hue, and each job has one colour (24). Values are
Primer's (ADR 0024), defined in `web/src/index.css` for light and dark. Nothing outside
`components/ui/` names a hex or palette colour (`test/theme.test.ts`).

| Role      | Tokens                                                                                        | Means                                                                                                        | Never                         |
| --------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Neutral   | `background`, `foreground`, `card`, `popover`, `muted`, `muted-foreground`, `border`, `input` | Surfaces, text, lines                                                                                        | Status                        |
| Accent    | `primary`, `ring`, `link` (Primer `fgColor-accent`, links in words)                           | The one primary action in a view, links, keyboard focus                                                      | The current or selected thing |
| Selected  | `accent` with a `foreground` border                                                           | The current Idea, the open tab, a pressed toggle                                                             | Focus                         |
| Live      | `status-live` (Primer success)                                                                | A Session that is running; moving, one that is Working (3.12)                                                | Done or finished              |
| Attention | `status-attention`, `status-attention-muted`                                                  | Needs the Owner soon: Waiting, a Missing Workspace, a meter past its first line, GitHub trouble, Not applied | Failure                       |
| Danger    | `status-danger` (text), `destructive` (fill)                                                  | Work has failed, a meter past its last line, an action that destroys                                         | A warning                     |
| Done      | `status-done` (Primer done)                                                                   | A finished Ticket, a merged PR, a Finished Session                                                           | Running                       |
| Flow      | `flow-*` (8)                                                                                  | Which Flow an Idea is on                                                                                     | Status                        |
| Decor     | `decor-blue`, `decor-cyan`, `decor-pink` (Primer accent, ANSI cyan, sponsors)                 | Decoration on a surface: washes, gradients, glows, hairlines (3.12)                                          | A mark; status                |
| Terminal  | `terminal-*` (19)                                                                             | The xterm.js palette only                                                                                    | The rest of the UI            |

Each status colour pairs with an icon or words, and meets 3:1 for icons and 4.5:1 for text in
both Appearances (`test/contrast.test.ts`). A status has three forms (ticket 836): its **mark
colour**, the token itself, for a dot, a meter's tick or a line; its **quiet pair**, a pale fill
with deeper words, for a Badge or a status icon on its own ground; and, for Danger, the
`destructive` fill of an action that destroys. Live's and Done's quiet pairs are derived in
Tailwind's theme, never written as a value: the fill is the hue at 14% over whatever the Badge sits
on (`status-live-muted`), the words the hue a fifth of the way to the foreground, deeper in light
and lighter in dark (`status-live-muted-foreground`), each reading at 4.5:1 on every text surface.
Attention's pair is its wash below; Danger has none, since no state is Danger (2.2). An attention notice or badge is Primer's warning: it
stands on the `status-attention-muted` wash, its icon and title in `status-attention`, its words in
`muted-foreground`, each 4.5:1 on the wash; one `attention` variant of the Alert and the Badge draws it
(ticket 474). Danger's words and marks are `status-danger`; `destructive` is only a fill, the
destroying button's. In dark, `status-danger` is Primer's red 3, a step past `fgColor-danger`,
which reads 4.44:1 on the raised face of a sheet, Dialog or menu (ticket 624). A notice in danger is failing work and says `role="alert"`, so a warning drawn
in danger fails `test/theme.test.ts`. Overlays dim the page with one `overlay` token, black at
50% in both Appearances, so a dialog over a sheet stands apart in dark too: the Dialog, the
AlertDialog, the Sheet and the phone's swipe-down Drawer all take it (tickets 476 and 404). A part of a
page can show the other Appearance with `.light` or `.dark` on its own root, as the Design page
does (ticket 201); every token is set in the light rule, so nothing dark leaks into a `.light` part.

**Decor is a surface, never a mark** (24, ADR 0046). Its three hues are Primer's own and none is a
status hue, so no wash reads as Running, Waiting, failed or done. No dot, icon, badge, status
text, count or chip border is drawn in Decor. A wash shows a Decor hue at most at
`decor-wash-alpha` (light 0.16, dark 0.14), the strongest blend, in steps of 0.02, over which
foreground and muted text keep 4.5:1 and the Live and Attention markers 3:1 on every text surface
(`test/contrast.test.ts`); a step weaker reads faint in dark. In what floats, a wash stands on a
`shade-band`, never on the raised face, where grey words over it fall under 4.5:1 in dark (ticket
624). Washes that overlap never add up past it. Gradients interpolate in
oklch. A Flow's colour may tint a surface only where that surface means the Flow (the Idea sheet's
header, a Pipeline miniature).

### 1.2 Type

| Style     | Font and size                                   | For                                                                                                                                                                              |
| --------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Display   | Geist 24 px, semibold, −0.02 em: `text-display` | An empty state's title (EmptyTitle); its lead words at 600, the rest at 400 in `muted-foreground`. Its size also carries a Home tile's number, a `Figure` in the Data face (3.8) |
| Title     | Geist 16 px, semibold, −0.01 em: `text-title`   | The TopBar's place name; a sheet's, a Drawer's, a Dialog's, an AlertDialog's and a Card's title                                                                                  |
| Heading   | Geist 16 px, medium, −0.01 em: `text-heading`   | A section in a page: its `h2` or `h3`; a group inside a sheet or card takes the Label                                                                                            |
| Label     | Geist 12 px, medium, +0.05 em: `text-label`     | A group's name inside a sheet or card, in muted capitals, its count on the right: `GroupLabel`                                                                                   |
| Body      | Geist 16 px                                     | Text, inputs (16 px stops a phone zooming in)                                                                                                                                    |
| Secondary | Geist 14 px, `muted-foreground`                 | Descriptions, subtitles                                                                                                                                                          |
| Caption   | Geist 12 px, `muted-foreground`                 | Counts, times, badges, a row's meta line; the smallest size anywhere                                                                                                             |
| Code      | Monaspace Neon 13 px, `text-code`               | Paths, branches, commands, ids, Prompts, code, the terminal; one size everywhere                                                                                                 |
| Data      | Monaspace Neon, the size of the words around it | A reading's value, as a `Figure` draws it (1.8); data, not code, so not 13 px                                                                                                    |

One code-block style everywhere: `.code-block`, the Code style on `muted` with the 6 px inner
radius (1.5) and 8 by 12 px padding, wrapping its lines, for Claude's Markdown code and a tool's
shown text alike; inline code takes the same radius (ticket 476, `test/code-and-overlay.test.ts`).
Code has one size: anything in `--font-mono` takes `text-code`, inline code, a key chip and a
dense line under a card included; only a field keeps 16 px on touch (ticket 834,
`test/code-and-overlay.test.ts`). The terminal reads `--font-mono` itself. Nothing is set under
Caption's 12 px (`test/theme.test.ts`). Weights are 400, 500 and 600 only.

**The three title tiers are classes** (ticket 837): `text-display`, `text-title` and
`text-heading` are font-size tokens in `index.css` that carry their weight, tracking and line
height, so a title is one class. The registry's titles take their tier, and nothing else sets a
tracking or a size above Body: no `tracking-*`, `text-lg` or larger anywhere in `web/src`,
`components/ui/` included. A row's or a notice's title is Body or Secondary, not a tier, and an
AlertTitle wraps rather than clipping. A section heading is an `h2` or `h3` with `text-heading`,
not a component, since each keeps its own level, `id` and layout (`test/one-of-each.test.ts`).

**A group inside a sheet or card has one label** (ticket 850): a set of rows, or the box that
holds them, is named by `GroupLabel`, the Label tier (`text-label`, a fourth token beside the
three) in `muted-foreground` capitals, its count muted at the regular weight on the right
where the group has one ("1 of 3 done", "3"). An Idea sheet's Tickets and Children folds,
History and On GitHub, and Recover's Conversations and Unsaved work use it; with `heading` it is
the group's `h2`, the count kept out of its name. A page's section keeps the Heading: Settings'
sections, Home's Needs you (its heading stands on the page, over the Card that holds its rows)
and the board's lines. Inside a sheet nothing is at 16 px but its Title. A form's fieldset
keeps its legend, and nothing else sets capitals or the Label (`test/one-of-each.test.ts`).
A row's meta line stays one step below its title, 12 px under 14 px (2.4).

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
- **Space by role, stepping up with the screen** (ticket 857): two spacing tokens grow at the
  layout's own widths, 768 px and 1024 px. A card's padding, `p-card`, is 16, 18 and 20 px; the
  gap in a grid of cards, `gap-grid`, is 8 (between related items), 12 and 16 px. `Card` carries
  the padding itself and no card sets its own; a card that is a list of rows (`size="rows"`,
  Needs you) keeps it at its sides and 4 px above and below, since its rows bring their own room
  (`test/spacing.test.ts`). Home's tiles and Workspace cards stand `gap-grid` apart, so their
  columns line up, and Home's groups (Needs you, the tiles, the cards) a card's padding apart, so
  the space between groups is always more than the space inside one. A Settings section's heading
  stands `gap-grid` over its content.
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

- **Radius:** four steps, all from `--radius` (10 px), and a surface is one step larger than
  what it holds, so a nested corner never matches the one around it: `rounded-xl` 14 px
  (`--radius` + 4 px) for cards, dialogs, alert dialogs, popovers and the phone's sheet, on its
  open edge only; `rounded-lg` 10 px for what sits inside them, notices, group boxes
  (`sheet-group`, an Idea sheet's Session and On GitHub rows), wells, Home's stat tiles (ticket
  851), and the menus and lists
  that float over a surface (a DropdownMenu, a Select's or Combobox's list);
  `rounded-md` 8 px for controls, chips, rows and hover blocks; `rounded-sm` 6 px inside
  controls (a checkbox, a menu's item, a code block, inline code); and `rounded-full` for dots,
  pills and counts. A side sheet stands flush on the screen's edge, with no corner. Nothing else,
  `components/ui/` included: no `rounded-xs`, no `rounded-2xl` or larger and no bracketed radius;
  `rounded-[inherit]` takes its parent's step. A test fails on any other, and on a surface or menu
  off its step (issues 830 and 848).
- **Elevation:** only a layer that floats above the page casts a shadow (ticket 835, the
  Owner's call). The page's own surfaces (cards, chips, rows, fields, Buttons) sit flat on it,
  each edged by its border or its shade. What floats takes one of three levels, each a shadow
  token with a light and a dark value from Primer's own shadows (ADR 0048). Nothing names a
  shadow of its own, `components/ui/` included: no Tailwind `shadow-xs` to `shadow-2xl` and no
  arbitrary shadow. A control (a Button, a field, a Select's trigger, a switch or toggle) stands
  flat, its edge its border, and a selected one keeps its face, not a shadow. A shadow barely
  shows on a dark page, so in dark what floats also takes `shade-raised` as its face, and its
  height reads by tone as well.

  | Token             | From Primer's            | For                                                                 |
  | ----------------- | ------------------------ | ------------------------------------------------------------------- |
  | `shadow-floating` | `shadow-floating-small`  | Popovers, menus, tooltips, a Select's list, the view switch, toasts |
  | `shadow-overlay`  | `shadow-floating-large`  | Sheets, drawers and dialogs                                         |
  | `shadow-dragged`  | `shadow-floating-xlarge` | A chip in a drag                                                    |

- **Shades:** tonal steps of the neutral surfaces, each a token per Appearance from Primer's own
  neutral backgrounds. A surface may also shade from its own colour towards a step, lit from the
  top, in OKLCH (the top-lit shading). A shade is neutral, or Decor at the wash alpha; a shade of
  a meaning colour is a mark, not a shade, and keeps to 1.1.

  | Token          | What it is                         | From Primer's, light and dark                                                                                       |
  | -------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
  | `shade-inset`  | A well set into the page           | `bgColor-inset`                                                                                                     |
  | `shade-band`   | A sheet's header, a group's ground | `bgColor-muted`                                                                                                     |
  | `shade-raised` | An elevated surface's face         | Light: `bgColor-default`, the card. Dark: a step lighter than the surface it stands on, from Primer's neutral scale |

  The three shades differ in both Appearances. Where two of Primer's named backgrounds come to
  one value (`bgColor-inset` and `bgColor-muted` in light, `bgColor-muted` and `overlay-bgColor`
  in dark), the shade takes the next step of Primer's neutral scale in the same direction, so a
  well, a band and a raised face never look alike: light's `shade-inset` is neutral 2, dark's
  `shade-raised` neutral 3. Each shade is a colour utility (`bg-shade-band`), and its top-lit
  shading is `shade-lit shade-lit-<shade>`: a raised face and a band darken towards their foot,
  and a well, in its lip's shadow at the top, lightens below.

- **Depth keeps every rule it sits inside:**
  - **Edges:** a border that shows a control's edge stays, at 3:1 against the surface beside it.
    A shadow adds depth and never replaces a border. A control's edge is its own token,
    `control-edge` (`border-control-edge`), apart from shadcn's `input`, which stays its dark
    fill: Primer's `borderColor-emphasis` in light, and in dark the next step of Primer's neutral
    scale (`#9198a1`), since `borderColor-emphasis` reads 2.81:1 on `shade-raised` (ticket 373,
    the Owner's call). Input, Textarea, Select, Combobox, RadioGroup and the outline Toggle use
    it; `test/contrast.test.ts` holds it at 3:1 on the page, `shade-inset`, `shade-band` and
    `shade-raised`, and the text on a control's fill at 4.5:1.
  - **Contrast:** foreground and muted text keep 4.5:1, and the Live and Attention markers 3:1, on
    every shade and over the worst point of every shading, in both Appearances, tested as the
    Decor blends are (`test/contrast.test.ts`).
  - **Never as meaning:** elevation and shade never mark status, selection or focus. Selected
    stays `accent` with its border (1.1), focus stays `ring`. A card never marks the selected or
    the Waiting one by a shadow or a shade.
  - **Page notices stay flat:** a notice under the TopBar is a flat band (3.10, ADR 0040), with no
    shadow and no shade.
  - **Nothing stands higher inside what floats:** a sheet or Dialog is already at
    `shadow-overlay`, so nothing in it takes a shadow or a card of its own. A
    group inside it (an Idea sheet's Session row, its On GitHub rows) stands flat on its ground,
    `shade-band`, one step inside the sheet's corner: one class, `sheet-group` (`rounded-lg bg-shade-band
    p-3`), whose layout stays with each caller (ticket 837), its name a `GroupLabel` (1.2,
    ticket 850); only what floats over it again (a
    Select's list, a Popover, an AlertDialog) takes its own level. Cards and chips rest on pages,
    never in sheets.
  - **Smooth:** box-shadow never animates (1.6, rule 12). A level changes only when something
    floats or a drag picks a chip up. Then a pre-drawn shadow layer fades in by opacity while the
    surface moves by transform (1.6, rule 1). A card or chip under a mouse takes no shadow: it
    lifts 1 px with its glow (Lift and press, below).
  - **Step by step:** a screen takes its borders and shades as its Storyboard designs it,
    and each step of a Storyboard names its elevation and shade as it names its 3.12 block.
- **Glow:** coloured light on a surface, not elevation. A blurred layer (`decor-glow`) behind its
  element, in Decor by default, at most at the wash alpha, so text over it still reads. It is
  static or fades by opacity; box-shadow and filter never animate. A glow in a meaning colour
  marks a moment that already means something (a reachable Stop during a drag, a meter crossing a
  line) and then rests (`decor-glow-once`).
- **Lift and press:** with a mouse (`(hover: hover)`), a tappable card or chip lifts 1 px at
  `close` and its glow fades in (`decor-lift`); under a finger (a coarse pointer) it presses 1 px
  down at `hover` (`decor-press`), never shrinking, which is also its under-0.1 s answer (21)
  (ticket 849). Both move by transform, so neither shifts the layout. A menu's trigger doesn't
  press: the menu it opens is its answer. A Button doesn't either: a control stands flat (above),
  and its own colour is its answer, Home's TopBar Add Idea included (ticket 873).
- **Nudge** (ticket 856): a link to somewhere else (GitHub) nudges its trailing arrow 2 px the way
  it points, up and to the right, under a mouse at `hover` (`link-nudge`). Nothing moves under a
  finger or with reduced motion. The On GitHub rows take it.
- **One hover** (ticket 840): `accent`, Primer's own control hover, at the `hover` timing. A row
  or card whose whole area is one control takes it from one utility, `pressable`: `accent` under
  a mouse, and the same colour under a finger as it presses, since a phone has no hover and the
  press is its answer within 0.1 s (21). Item's link and button rows, Needs you's rows, the
  Meter's trigger and ButtonCard use it; no component sets a hover colour of its own or a
  fraction of `accent` (`test/hover.test.ts`), only shadcn's own controls keep theirs. A row takes
  the colour, never the press: a full-width row moving reads as a jump. Cards and chips keep
  `decor-press` as well, and their lift stays their extra mouse answer. Selected keeps its border
  (1.1), so it still differs from a hover.

### 1.6 Motion

| Token    | Duration and easing                                       | For                                                                                                            |
| -------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `open`   | 300 ms, Primer's enter curve                              | Anything else appearing: sheets, drawers, dialogs, the Move slide                                              |
| `close`  | 200 ms, Primer's exit curve                               | Anything else leaving                                                                                          |
| `hover`  | 100 ms                                                    | A control's own state: hover and press feedback                                                                |
| `snap`   | 150 ms in on Primer's enter curve, 100 ms out on its exit | A small overlay on its control: a menu, a Select's or Combobox's list, a Popover, fading and zooming from 95%  |
| `reveal` | 450 ms, Stripe's out-curve `cubic-bezier(0.2, 1, 0.2, 1)` | Decoration rising into place: an 8 px rise with a fade, a line drawing in, a page's content as it crosses over |

Behaviour timings (the 300 ms hold before a drag) are named constants, not motion tokens. So is
the **stagger**: 40 ms a step and six steps at most (`STAGGER_STEP_MS`, `STAGGER_STEPS` in
`web/src/decoration.ts`), so a staggered list is in place within 700 ms of its first draw; the
seventh item on arrives with the sixth. `open`, `close` and `hover` stay Primer's and keep their
jobs; `snap` is the small overlays' quicker step on Primer's curves (ticket 849); `reveal` is for
decoration only. A wide screen's Sheet fades in from 40 px off its edge at `open` and leaves the
same way at `close`, rather than travelling its whole width (ticket 855).

**The Owner's rule: every transition and movement has to be smooth, without exception** (principle 27, ADR 0029).
It is a hard rule: a change that jumps is a bug. On an iPhone, smooth means 60 frames a second.

1. **Only `transform` and `opacity` move.** Colour may change on hover and state. No other
   property animates, and no `transition-all`. A Collapsible's height is the one exception, at
   `close` or less, once checked on an iPhone. A long scroll area's foot fade (3.8) changes its
   mask's alpha, opacity at the foot, by the Owner's scroll rather than a clock, so it has no
   duration and can't jump.
2. **The five tokens above are the whole set.** Only `index.css` writes a duration or a curve;
   a class or a script names a token (`duration-(--motion-open-duration)`, `motionToken("close")`),
   and a test fails on a raw curve, a numbered duration class or a timing written into a
   script (issue 829). Library defaults are mapped onto the tokens in `index.css`, or a registry
   class names one; none keeps its own timing. An exit is shorter than its entrance. The
   Skeleton's pulse is the one motion for loading: the app's own `motion-pulse`, a 2 s loop
   rather than a transition, never Tailwind's `animate-pulse` (ticket 854). A Spinner marks a
   control that is busy, not a page loading.
3. **Nothing shifts.** Space is kept for what will arrive: a skeleton the size of the content, a
   notice that overlays rather than pushes, a key row that keeps its height when hidden. An action
   causes no layout shift at all, a stricter bar than the web's 0.1 for a whole page.
4. **Lists glide.** An item fades in or out, and every item that moved, neighbours included, slides
   from where it was (FLIP, by transform). The board remembers where it last drew each chip, so
   a Move made from a sheet that lands in a Session glides too, once, when the Owner comes back
   and the board is in view (ticket 365).
5. **Pages and views cross over.** A page change, a view change (Chat view and TUI view)
   and a Move that opens a Session run as one View Transition: Forward slides one way, Back the
   other, and a shared element (the TopBar, the Idea's chip and the Session's title) stays put.
   A shared name is on one element only, or the browser skips the whole change: the first load's
   cover, fading away with a TopBar of its own, keeps out of it (issue 556).
   Where the browser animates a swipe back itself, the app doesn't animate again. The pages slide
   3rem and fade through, the outgoing one at `close`; the incoming one's content rises 8 px into
   place as it fades in, on the `reveal` curve, and comes down 8 px on Back, Stripe's way
   (ticket 249). Under reduced motion it is the fade alone, at `close`. The phone's
   Back and every step up towards Home (the TopBar's Up included) go back, everything else
   forward. A sheet or pane over a page is no page change: arriving at a sheet's address, as by
   Up or Close Session from a Session's page, the sheet crosses over with the page, its header
   alone, and draws its sections once the page has crossed (`afterPageChange`), so the crossover
   draws little (ticket 422); the Session page's title lands as the sheet's title (ticket 600).
   A sheet that shows another thing in
   its place (a Child Idea's sheet opened from its parent's, the Recover pane from the Idea's
   details, ADR 0033) is a view change inside the sheet: the sheet stays put and its content
   slides as pages do, forward one way and Back the other, the outgoing at `close` and the
   incoming at `open`, its header's title the shared element. The first load shows the TopBar at
   once and cross-fades from it to the page (rule 9).
6. **A theme switch cross-fades in one frame**, page and terminal together.
7. **A drag follows the finger** by transform. The lift, the drop into its slot and a cancelled
   drag's return all animate. A dropped item never reappears where it came from.
8. **Reduced motion fades.** Under `prefers-reduced-motion`, slides, scales and FLIPs become a
   cross-fade at `close`, on Primer's curves. Nothing goes to zero, because a cut is a jump,
   save the browser's own scroll to a section of a long page (3.1). What
   changes in place keeps the `hover` timing: a control's colour, a Switch's thumb, a chevron
   turning. Nothing crosses the screen. A small overlay fades at `snap`, already short. A Spinner
   pulses instead of spinning, and a Skeleton keeps its pulse, an opacity change alone. A long
   scroll area's foot stays faded, still (3.8). Motion is never the only sign that something
   changed.
9. **Loading leads into content.** Its space is kept from the start. A Skeleton the size of the
   content shows after 1 s (3.3), and the content fades in at `open`.
10. **No jank.** Nothing blocks the main thread for more than 50 ms while something moves, and the
    Owner never waits for an animation to finish. Headless runs are noisier than a phone, so e2e
    records the longest block while the motion runs, from its first frame, and fails past 100 ms;
    a real phone is held to 50. A block is the page's work: e2e counts each frame from the main
    thread's CPU time in a Chrome trace (`e2e/frame-work.ts`), not from the clock, which a loaded
    runner stretches by taking the CPU away mid-frame (issue 481). A frame the trace doesn't
    cover keeps its clock time. The page's own start and first draw come before anything moves,
    so an entrance is counted from its first frame (`longestBlockFromEntrance` in `e2e/motion.ts`),
    never from the page's load or from whenever the test looks; a page change is counted until it
    has crossed over (`longestBlockWhileCrossing`). A sheet that draws many Selects at once draws
    each one's list the first time it opens and keeps it, so the sheet's first frame holds
    triggers only (a Workspace's Overrides, ticket 430).

**Decorative motion** (27, ADR 0046) keeps every rule above, and these:

11. **Entrances on a first draw only.** A reveal or a stagger runs on a page's or sheet's first
    draw (`useFirstDraw`), never on a refresh from the Host, a poll or a re-render. What rises is
    tappable from the first frame. An e2e that taps in a sheet that has just opened waits for its
    entrance to run first (`untilSheetRests` in `e2e/sheet.ts`): a busy runner draws a frame late,
    and the sheet slides on between a press and its release (issue 425).
12. **Box-shadow, filter and background-position never animate.** A glow fades a blurred layer by
    opacity; a moving light moves its layer by transform.
13. **Ambient loops** move by transform and opacity only, set `will-change` only while they run,
    pause when the page is hidden or the element is off-screen (`usePauseWhenUnseen`), and run one
    to a page (a running Session's ripples aside, which share one clock).
14. **Reduced motion:** a rise or a stagger becomes one fade at `close`, all together; a line
    drawing in fades; lift and press become a colour change at `hover`; a glow still fades; a loop
    doesn't run and shows its resting frame. Nothing goes to zero.

Checked by: a source scan that bans the properties and classes above; e2e that measures layout
shift around each action (under 0.001), records which properties animate, checks that every
animation under reduced motion is an opacity fade longer than 0 ms, and flags long animation
frames. For decoration, the scan also bans animating box-shadow, filter and background-position
and checks that the reduced-motion block stops every loop; e2e checks which loops run, and that
they stop when the page is hidden and under reduced motion (`runningLoops` in `e2e/motion.ts`),
and that text over a wash reads (`backdropContrast` in `e2e/colour.ts`). These run in Chromium only. What only an iPhone can show is listed in
`docs/research/motion-audit.md` §5, for the first real run.

### 1.7 Icons

lucide, 16 px, or 14 px in a chip, never smaller (`test/one-of-each.test.ts`). One icon means one
thing, and one thing has one icon (10). A state's mark, on its badge, chip or TopBar, is the one
2.2's Status table gives it:

| Thing                             | Icon                                                   |
| --------------------------------- | ------------------------------------------------------ |
| Waiting / Bell                    | `MessageCircleQuestion` / `BellRing`                   |
| Running / Finished                | filled dot / ringed dot                                |
| Missing Workspace                 | `FolderX`                                              |
| Waits on an Issue                 | `Lock`                                                 |
| Not synced yet / Not applied      | `CloudUpload` / `TriangleAlert`                        |
| GitHub read / trouble / local     | `CloudCheck` / `CloudAlert` / `HardDrive`              |
| Host unreachable                  | `ServerOff`                                            |
| Ticket done / open                | `CircleCheck` / `CircleDashed`                         |
| Carry on                          | `RotateCcw`                                            |
| Recover / a branch                | `LifeBuoy` / `GitBranch`                               |
| PR open / merged / closed         | `GitPullRequest` / `GitMerge` / `GitPullRequestClosed` |
| Opens GitHub in a new tab         | `ExternalLink`                                         |
| Chat view / TUI view              | `MessagesSquare` / `SquareTerminal`                    |
| Start Session / Close Session     | `Play` / `Square`                                      |
| Settings / Workspace settings     | `Settings` / `SlidersHorizontal`                       |
| Context fill / Plan usage         | `Gauge` / `ChartNoAxesColumn`                          |
| Skills setup                      | `WandSparkles`                                         |
| A folder on the Host / a git repo | `Folder` / `FolderGit2`                                |
| A drag handle                     | `GripVertical`                                         |
| A page's Sections index           | `ListTree`                                             |
| Add / Delete / Up / Close / More  | `Plus` / `Trash2` / `ArrowLeft` / `X` / `Ellipsis`     |
| Close keyboard                    | `KeyboardOff`                                          |
| Copy / Copied                     | `Copy` / `Check`                                       |
| Suggest a Route / Stop suggesting | `Star` / `StarOff`                                     |

An icon alone is allowed only for Up, Close, Add, Settings, Workspace settings, More and a drag
handle, whose row's own words name what it moves and whose accessible name says so (`Move
Retro`), and the keys of the TUI view's key rows that a keyboard draws as a symbol (the
arrows, Enter, Paste, Close keyboard), each named for its key (ADR 0066); every other control carries a word. The one exception is the compact plan meter on a Session's TopBar,
its icon and number beside context fill, with its words in its accessible name and a tap away
(3.2, ADR 0039).

### 1.8 Numbers

Every figure is tabular: the body sets `tabular-nums` once in `index.css`, so a count, a
percentage or a time keeps its width as it changes and a column of them lines up; only Claude's
prose in the Chat view (`.markdown`) sets proportional figures back. No component sets figures
of its own (`test/theme.test.ts`).

Figures take two faces by their role (amended for ticket 836). **Data**, a reading's value such as
a meter's percentage, a context reading or a chip's progress, is a `Figure`, in Monaspace Neon at
the size of the words around it (1.2's Data). **A count in words**, inside a sentence or a label,
keeps the text face.

A `Figure` is a reading with a denominator or a unit: its value strong (`font-medium`, in the
foreground, or its meter level's colour past a line), its unit before it and the rest after it
muted. "**3** of 5 done", "**84K** of 200K tokens", "5h **62%**". The percent sign belongs to
the value. Tokens read in short, from `Intl.NumberFormat`'s compact notation, since a thousand
tokens means little and the short form fits a phone's popover. A count that labels a heading or a
name (a stop's count, a Flow tab's, a Progress fold's "3 of 5 done") is muted as a whole and is no
`Figure`, since the name leads. A count inside a sentence ("3 in the Idea queue", "2 Waiting") is
words and takes its sentence's colour (4). A change or meaning line is the one exception (ticket 851):
under a number the Owner checks first (Home's tiles) and in "Since you last looked", only the
number or time is in ink, `foreground` at medium weight, and its words stay muted: "5h limit by
**16:40** at this pace", "Your turn on **2**", "Since you last looked: **2** Moves". `Ink` draws
such a line (`inkParts` finds its figures); a window's name, "5h", is a name and stays muted.

## 2. Components: which one for which job

Pick by the job (2), then check the phone note. A hand-built component is allowed only where no
shadcn component carries the meaning (the Metro line, the chip, the Meter, the TopBar, the status
line), and it follows shadcn's style and these tokens. Two hand-built pieces are decoration (3.12):
an empty state's **illustration**, an SVG inside shadcn's Empty (its EmptyMedia), and a Workspace
card's **Pipeline miniature**, one short line per Flow in its colour and a dot per Idea at its
Stop, inside the Card. Both are `aria-hidden` pictures of what words already say, drawn with
tokens only (Decor for washes, `border` and `muted-foreground` for lines, a Flow's colour only
where it means that Flow), from state already loaded, with no hover-scrub.

**From action to UI (ADR 0047).** Every control starts from what the Owner is trying to do,
never from what is on screen now: the Action at one step of an Intent's Storyboard (ADR 0048).
Answer in order: what the Owner is doing (going somewhere, looking, choosing, acting, entering
text); how many options or actions there are, and whether
the set is fixed or can grow; how often it comes up; what a mistake costs. Then take the row
below, and the section it names for the detail. A set **can grow** when its members come from the
Owner's settings (Stages, Routes), from data (Workspaces, Ideas, Sessions, folders,
conversations) or from the product as it gains features (Flows: Decide came later); judge it at
three times today's count. A set is
**fixed** only when the product closes it (the Appearances, the Chat and TUI views).

| The Owner is                                 | The set                          | Use                                                                                                                                                                        | Not                                                          |
| -------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Going to a place                             |                                  | Page (2.1, 3.1)                                                                                                                                                            | A sheet or Dialog                                            |
| Looking at one thing and acting on it        |                                  | Sheet over its list (2.1)                                                                                                                                                  | A page; a Dialog                                             |
| Creating something small                     | One to three fields              | Dialog, or an inline form under its list (3.5, 3.8)                                                                                                                        | A sheet; steps                                               |
| Editing what exists                          |                                  | Inline, saving on its own (3.5)                                                                                                                                            | A Dialog; an Edit button; Save                               |
| Seeing the detail behind a value             |                                  | Popover, by tap (2.1)                                                                                                                                                      | Hover; a Dialog                                              |
| Doing what can't be undone                   |                                  | AlertDialog naming the item, opened by an outline Button (2.3, 3.4)                                                                                                        | A default Button to open it, or one beside frequent controls |
| Doing what the view is for                   | One action                       | Button, default, in the first screen on a phone (3.4)                                                                                                                      | In a menu; below the fold; a gesture only (20)               |
| Doing one thing to one of several objects    | Two or three, fixed              | A Button each, the likely one default                                                                                                                                      |                                                              |
|                                              | Four or more, or can grow        | Select of the objects, on the likely one, and one default Button for the verb (2.3)                                                                                        | A Button per object                                          |
|                                              | Past about ten                   | Combobox and one default Button (2.3)                                                                                                                                      | A Select the Owner scrolls                                   |
| Doing other things to one thing              | One or two                       | Outline or ghost Buttons beside the primary                                                                                                                                |                                                              |
|                                              | Three or more, or can grow       | More: a DropdownMenu (2.1)                                                                                                                                                 | A row of Buttons; the primary in the menu                    |
| Choosing a value that applies at once        | Two to four, fixed, short labels | ToggleGroup (2.3)                                                                                                                                                          |                                                              |
|                                              | Two to five, each needing a line | RadioGroup (2.3)                                                                                                                                                           |                                                              |
|                                              | More, or can grow                | Select; past about ten, Combobox (2.3)                                                                                                                                     | Buttons; a RadioGroup                                        |
|                                              | On or off                        | Switch (2.3)                                                                                                                                                               | A Checkbox outside a form                                    |
| Moving between sections of different content | Fixed, fits the phone's width    | Tabs (2.3)                                                                                                                                                                 |                                                              |
|                                              | Can outgrow the width            | Tabs for the sections that hold something, and the shown one, that fit; the rest under More, a DropdownMenu at the row's end; what needs the Owner keeps its tab (17; 3.8) | Tabs that scroll sideways, wrap or shorten their words       |
| Going into one of many things                | Can grow                         | Item rows, or Cards on Home (2.4); a filter once they pass a screen (3.11)                                                                                                 | A Select to navigate; a Button per thing                     |
| Marking several of a set                     | Can grow                         | Checkbox rows (2.3)                                                                                                                                                        | A ToggleGroup                                                |
| Picking a folder on the Host                 | Can grow, nested                 | Breadcrumb and rows (3.11)                                                                                                                                                 | Typing a path                                                |
| Sizing two places shown side by side         | A wide screen only               | Resizable: a divider dragged, or moved with the arrow keys, its size kept on the Device (3.6, 3.9)                                                                         | A Slider; a width setting in Settings                        |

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
- **A pick that acts.** Where choosing the object is the whole action, the action is undone as
  easily as it was done (a Move back, an Override set back to the Pipeline's), and the place's one
  default Button already belongs to another action (3.4), choosing in the Select or Combobox does
  it, with no verb Button beside it: its label names the verb (`Move to`, `Override a Stage`),
  and each item's quiet line says what picking it does ("Opens a Session at Implement"). Anywhere
  else the verb is one Button.
- **A suggestion says why** (ADR 0072). Where the Owner's process calls for one next step, that
  step is the place's default Button, first, and the quiet line under it starts "Suggested:"
  with its one-line reason ("Suggested: Cut it into tracer-bullet tickets"), joined to the
  Button by `aria-describedby`; the next option is outline with its own reason. A reason fits
  one line on a 390 px phone, 44 characters at most, and sits above any other quiet line, so a
  Button carries two at most. The word marks the suggestion: no Badge and no colour
  (decoration never marks, 3.12). Where the process forks, nothing is picked for the Owner:
  each option shows with the driver that decides it (#896, worked example "a fork" below). A
  picker shows its picked option's line under its trigger, as a FieldDescription, so the Owner
  reads why before acting. Under a Move's Button, the one other line says why it carries on the
  conversation or starts fresh ("Carries on: needs this conversation", "Fresh: a clean window
  per build"), or, past the context line, to compact first ("Past your context line: compact
  first"), 44 characters at most too; carrying on a running Session, that same line holds its
  context fill and Compact first. An optional step (Retro, after a build) is never the default:
  an outline Button with its "Optional:" line, so a view whose one next step is optional has no
  default Button.
  The reasons and the mark are the Owner's: in a Stage's editor each Route's reason is an Input
  under its name, saving on its own (3.5), and its More's Suggest this Route, or Stop
  suggesting on the suggested one, moves the mark at once, off the Stage's other (#897).
- **No step that decides nothing:** a picker with one option is just its action; an empty set is
  an Empty with the action that fills it (2.2); what undoes isn't confirmed (9); an edit doesn't
  open a Dialog (3.5).
- **Check it on a phone** with the set at three times its size: the place's own content and its
  primary action stay in the first screen (5, 1.3).
- **Side by side only where each value shows whole.** Several Selects for one thing (a Stage's
  Launch options) stack one a row, each its label above, on a phone, and sit side by side from
  768 px, so no value is cut.

**Worked example: starting an Idea.** An Idea in the Idea queue is started on a Flow from its
sheet. The job is steer: daily, often on a phone, and a Move back undoes it. The Owner does one
thing (start) to one of several objects (the Flows): eight with the defaults, and a set that
grows with the product, as Decide did, so judged at three times: 24, past about ten. The guide's
row is a Combobox of the Flows, each with its dot, name and its driver, its line on when to pick
it (edited in Settings), opening on Grill (the main Flow, "Most Ideas start here"), its filter
above the list taking no focus by itself so a phone's keyboard stays down, the picked Flow's
driver under the trigger, fading in anew with each pick, and one default Button that names the
result, `Start Grill`, changing with the choice. The common case stays one tap; another Flow is two more.
Not a Button per Flow: at the 44 px target, eight Buttons and their gaps take 408 px, about half
a phone's screen, push the Idea's title and notes out of the first screen, make every Flow look
like the primary action, and need one more Button for each new Flow. The same job looks the same
everywhere (25): Add decision picks its Flow from the same rows, but from a smaller set, the Flows
that answer a question (three, nine at three times), so as a Select.

**Worked example: a fork.** At Grill, Matt Pocock's process branches on a question about the
work that only the Owner can answer: spec it, prototype it, chart a map, or build it now (#896).
The Owner chooses one of a set of two to five, each needing its line, the driver that decides it,
so the guide's row is a RadioGroup: a visible legend, "Pick the next step", over shadcn choice
cards (Field and RadioGroupItem inside a FieldLabel), each the Route's words as its title and its
driver under it as the FieldDescription, the whole card the 44 px target, none picked, since
k-factory never makes a pick the process doesn't; a picked card's border and ground change at
`open`'s timing, with no transition under reduced motion. Under the cards, one verb, one Button: the
place's default, disabled and reading "Pick a way" until a pick, then naming the picked Route,
its words fading in anew with each pick (shorter under reduced motion, still a fade), described
by the picked card's driver. The lines on what the Move does land under it for the picked Route,
gliding what is below aside (1.6 rule 4); busy and failure show on that one Button (3.4). Not a
Button per option: four equal Buttons read as four primaries. Not a Combobox: it hides the
drivers, which are the point. Five cards at most keep the Idea in the first screen; a sixth
option and on go to Move to, with their drivers.

### 2.1 Places: where content opens

| Component                       | Use when                                                                                                      | Not when                                                | Phone                                                                                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Page (a layout with the TopBar) | A place in the hierarchy (Home, a Workspace, a Session, Settings)                                             | A detail of something on the current page               | Full screen, TopBar with Up                                                                                                           |
| Sheet                           | The detail of one thing and its actions, over its list: an Idea, Workspace settings, a Stage's editor         | A short question, or something new being created        | A Drawer from the bottom (swipe down or Close to dismiss); a Sheet from the right on a wide screen. In the URL. Never stacked         |
| Dialog                          | Creating something small (one to three fields) that doesn't exist yet; a row's problem with its one fix (2.4) | Detail of an existing thing; anything long              | Centred, the keyboard pushes it up; one that holds the folder picker fills the screen (3.11); a row's fix is a Drawer from the bottom |
| AlertDialog                     | A choice that can't be undone, or must be made before going on                                                | Anything undoable (9)                                   | Names the item and the consequence                                                                                                    |
| Popover                         | The detail behind a glanceable value (a meter, a count)                                                       | Actions beyond one link; anything the Owner must act on | Opens by tap, never by hover                                                                                                          |
| Tooltip                         | The name of an icon button on a fine pointer                                                                  | Anything the Owner needs to know                        | Absent: it never carries meaning                                                                                                      |
| DropdownMenu                    | Three or more secondary actions on one thing; the sections a row of Tabs has no room for (More, 2)            | One or two actions; the primary action                  | A list of 44 px rows                                                                                                                  |
| HoverCard, ContextMenu, Command | Not used: no hover or right-click on a phone, a long-press is a drag; a Combobox filters its own list (2.3)   |                                                         |                                                                                                                                       |

### 2.2 Status and feedback

| Component          | Use when                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Not when                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Badge              | A state from the Status table below, as `StatusBadge` draws it: its role's quiet pair (1.1), grey for a neutral state, with its mark. `outline` for a label (a Launch option, a file's change, a Stage); `secondary` for a count                                                                                                                                                                                                                                                                                                                         | Anything interactive; long text; a state written by hand                              |
| Alert (notice)     | A state that lasts and that the Owner should act on: Exited, Host lost, Waits on, Limited                                                                                                                                                                                                                                                                                                                                                                                                                                                                | The result of a single action; ambient status. `role="status"` unless work is failing |
| Callout            | A failed action: attached to its control, floating over the page, until fixed or dismissed (3.10)                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A lasting state; anything the Owner didn't just do                                    |
| Meter (hand-built) | A level against a limit: context fill, plan usage, as `role="meter"` with its lines passed in and marked on its track; `MeterPopover` puts it in a TopBar with its detail a tap away. Inline in a row at text size, `variant="ticks"` draws it as seven ticks in the bar's 40 px, the unlit ones as dots, wherever a bar would be too thin to read (ticket 838); a meter with room of its own keeps the bar. With no lines it is the one progress bar (issue 831): a task with a known end, longer than 10 s, such as an Update, as `role="progressbar"` | A task's steps drawn with lines; an unknown wait                                      |
| Spinner            | An unknown wait of 1 to 10 s, in place of the result or inside the busy button                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Under 1 s; a whole page whose layout is known                                         |
| Skeleton           | A page or list whose layout is known, loading for 1 to 10 s: the board, the Chat view                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | A single control                                                                      |
| Empty              | A list or page with nothing in it yet: says why and offers the action that fills it                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | An error or an outage (6)                                                             |
| Toast (Sonner)     | Not used. Results show beside their control, lasting states in the page (18)                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |                                                                                       |

**Status.** One set of states, `STATUS` in `web/src/status.ts`, each with one label, one colour
role from 1.1 and one mark from 1.7; `StatusBadge` draws one, and the chip's and TopBar's marks
read theirs from it. A Session shows one state, `statusOf`: its ending once it no longer runs;
while it runs, Waiting, then the Bell, then Finished, then Working, then Your turn. A badge's
dot rests: Working moves on the chip and the TopBar (3.12). Danger is no state: failing work is a
notice, a Callout or a meter's level. A state needs a colour only when it needs the Owner, and
then an icon with it; a neutral state is its words alone (`test/design-specimen.test.ts`).

| State                | Colour role | Mark                    |
| -------------------- | ----------- | ----------------------- |
| Working              | Live        | filled dot              |
| Your turn            | Live        | filled dot              |
| Running              | Live        | filled dot              |
| Waiting for you      | Attention   | `MessageCircleQuestion` |
| Rang the bell        | Attention   | `BellRing`              |
| Finished             | Done        | ringed dot              |
| Exited               | Neutral     | —                       |
| Stopped              | Neutral     | —                       |
| Closed               | Neutral     | —                       |
| Cleared              | Neutral     | —                       |
| No Session yet       | Neutral     | —                       |
| Reconnecting…        | Neutral     | `Spinner`               |
| Missing              | Attention   | `FolderX`               |
| Transcript missing   | Neutral     | —                       |
| Transcript not known | Neutral     | —                       |

### 2.3 Choosing and acting

| Component                    | Use when                                                                                                                                                                                                                                                                                                                                                         | Not when                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Button, default              | The one primary action in a view (Add Idea, Start Session, Carry on)                                                                                                                                                                                                                                                                                             | A second action in the same view                             |
| Button, outline or secondary | Other actions (Go to latest over the Chat view); secondary, filled, for a row's fix after the view's first (2.4)                                                                                                                                                                                                                                                 |                                                              |
| Button, ghost                | Icon or dense actions inside a row                                                                                                                                                                                                                                                                                                                               | The only way to do something important                       |
| Button, destructive          | Only the confirm inside an AlertDialog that destroys                                                                                                                                                                                                                                                                                                             | The button that opens that dialog (outline with danger text) |
| ToggleGroup                  | Two to four options that show the same thing differently, or a setting whose labels say enough: Chat or TUI, Appearance                                                                                                                                                                                                                                          | Switching between different content                          |
| Tabs                         | Sibling sections of different content in one place, in the URL: the Flows of a Pipeline                                                                                                                                                                                                                                                                          | A setting                                                    |
| RadioGroup                   | Two to five options that each need a line of explanation: a Session policy                                                                                                                                                                                                                                                                                       | Many options                                                 |
| Select                       | One of four or more, or of a set that can grow; where space is short: an Override, a Route's Stage                                                                                                                                                                                                                                                               | Two or three fixed options, which show (22); past about ten  |
| Combobox (Base UI's)         | One of a set that can pass about ten: a Select's trigger, its list filtered as the Owner types: Move to, the Flow picker; for a pick that acts, an outline Button naming the verb opens it (Override a Stage)                                                                                                                                                    | About ten or fewer, which a Select shows                     |
| Switch                       | An on/off setting that applies at once                                                                                                                                                                                                                                                                                                                           | Inside a form with a Save                                    |
| Checkbox                     | Marking items in a list, or an option that applies together with an action, as a Move's Compact first                                                                                                                                                                                                                                                            | A setting that applies at once                               |
| Collapsible                  | A section the Owner folds away and the device remembers: Done, a turn's tools, an Idea's Tickets and Children. Its row is `FoldTrigger`, a muted chevron that turns, then the words, which are a `GroupLabel` with its count where the fold is a group in a sheet (1.2); the Metro line's Done Stop folds from its pill and "Show all N" is a ghost Button (3.8) | More than two levels (13)                                    |

### 2.4 Collections and input

| Component              | Use when                                                                                                                                          | Not when                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Card                   | A top-level thing the Owner goes into, in a grid: a Workspace on Home; a number the Owner checks first, as a tile (3.8); padded by `p-card` (1.3) | Grouping a settings section (use space and a heading, 25) |
| Item (row)             | A member of a list: History, Tickets, Child Ideas, Needs you, Stages, Routes                                                                      | A top-level thing in a grid (Card)                        |
| Separator              | Between sections where space alone isn't enough                                                                                                   | Decoration                                                |
| Breadcrumb             | The folder shown in the folder picker, each folder above it a tap back up (3.11)                                                                  | Places in the app, which the TopBar's Up reaches (3.1)    |
| ScrollArea             | A panel's own scroll: the Pipeline panel beside the terminal                                                                                      | A page's scroll, which `PageMain` does, at any width      |
| Table                  | Not used: it doesn't fit a phone                                                                                                                  |                                                           |
| Field, Input, Textarea | Every text entry: a label above, a description below, the error under the field                                                                   | Placeholder as the only label                             |
| Compose field          | A message to a Session under the Chat view; Send beside it, Enter a new line                                                                      | Other text entry: only here does the place stand as label |

**One row recipe** (ticket 837): a row of a list is a `ListRow`, Item at its `row` size, in an
`ItemGroup`. The size holds the row's geometry: 36 px tall, 44 px on a coarse pointer, its words
in line with the list's heading and its own 8 px inset bled past them, so a target's hover
reaches beyond the words. Its title reads at the row's regular weight, free to truncate, and its
one meta line is Caption, wrapping (a long branch name adds `truncate`). With `asChild` the whole
row is its one link or button, opening the thing (Child Ideas, On GitHub, Recover, the folder
picker); `action` puts a control beside that target (On GitHub's Change). A leading icon or dot
is `ItemMedia`; a control inside a plain row is `ItemActions`; a state is `StatusBadge`, trailing
the title's words (2.2). No list builds a row of its own (`test/one-of-each.test.ts`). Home's
Workspaces stay Cards, and Settings' Stage and Route rows, a list reordered by a handle, keep
their own.

**A row's trailing slot** holds one action, a Button, and its fill says whether the row needs
fixing (ticket 853): filled when its row has a problem to fix, outline when it only goes
elsewhere, ghost for a dense icon action. A later row to fix is secondary. Where the list is
what the view is for, its first row's Button is the view's one default (3.4) whatever its fill,
as on Home's Needs you (ticket 874); else the first row to fix is. Two or more secondary actions go under More, a DropdownMenu behind
`Ellipsis`, since a phone's row has room for one; never two Buttons at a row's end, and never the
primary in the menu.

**A row's problem with one fix** (tickets 840, 853): where a row shows a problem the app can fix
in one request, its trailing Button is the fix, `RowFix`, filled, its target the whole row. It
names the fix with an ellipsis (`Carry on…`) and opens a small centred Dialog, a Drawer from the
bottom on a phone (`AppSheetContent small`): the item as its title, why in one line, the fix as
its default Button and any way elsewhere outline beside it, never a form. Home's Needs you row for
a Session that Exited or Stopped by itself is the one today: Carry on, which opens the new Session
with its Prompt typed (3.6), and Open Session to look first; its state stays words beside the
title. A problem whose fix is elsewhere or larger stays a card, notice or pane.

An Item row gives way on a phone; it never makes its sheet wider. Its badges and title wrap, the
title truncating on its own line; in a row with buttons, its time is a caption under the title, so
the buttons keep their place at the row's end at any hour (ticket 341).

## 3. Patterns

### 3.1 Navigation and wayfinding (10, 11, 16)

- **Addresses.** `/` Home; `/w/:id` a Workspace, `?flow=` its tab; `/w/:id/i/:idea` an Idea's
  sheet over its board, `/w/:id/i/:idea/recover` its Recover pane, `/w/:id/i/:idea/recover/:conversation` one of its past conversations, read only (ticket 267); `/w/:id/settings` Workspace settings; `/s/:id` a Session, `?view=chat`
  or `terminal`; `/settings` Settings, `?tab=pipeline` or `k-factory` its tab, `/settings/stages/:stage` a Stage's editor, `/settings/design` the Design
  page, which shows this language as the app draws it, by these section numbers (ticket 201), and
  `/settings/design#3.10` one section of it (ticket 266); `/capture` opens Home with the capture's
  Dialog over it, for a bookmark or a home-screen shortcut: Home takes the address's place as `/`
  and the Dialog is a step over it, so Done or Back leaves Home and nothing behind (ticket 433). Opening a
  sheet, tab or view adds a history entry; closing a sheet by its own control goes back, so it leaves
  nothing behind (ADR 0044). A Dialog or AlertDialog opened over a place adds a history entry with
  no address of its own, so the phone's Back closes it onto the place, as its Cancel does; its own
  action goes back past that entry before it lands, so history never keeps a closed Dialog (ticket
  402's New Workspace). A browser lands the app's own Back a moment after it starts, WebKit's
  later than Chromium's, so a step taken meanwhile, as a chip tapped just after Close or a second
  Close, waits for it to land: the late Back never undoes the newer step (issue 547).
- **Up and Back.** The TopBar's arrow goes up to the parent place. Where the parent is the
  previous history entry it goes back, so Back and Up agree; otherwise it puts the parent in the
  current entry's place, so history never grows by Up (ticket 400). A view or tab switched within
  a place is that place's own step: Up goes back past it, and never leaves it behind the parent
  (ticket 401). The phone's Back always
  undoes the last step. Each place's parent: Home has none; Settings and a Workspace's board go
  up to Home; a sheet or pane goes to the page under it (an Idea's sheet to its board, Recover to
  the Idea's details, a Stage's editor to Settings); a Child Idea's sheet opened from its
  parent's is a step over the parent's, so Back returns to it, and Close leaves both for the
  board (ticket 403); a past conversation to Recover; the Design
  page to Settings; a Session to its Idea's sheet over its board (Storyboard 2), a Workspace
  Session to its board. Closing a Session from its page lands where its Up goes, in its place; so does deleting a
  Workspace, Home taking its entries' place, so Back never reaches what is gone. Carry on from a
  Session's page puts the new Session's page in its place (ticket 405).
- **TopBar.** Up (its arrow, labelled "Up" on every page), the place's name on up to two lines,
  never cut to a word, its subtitle (what it belongs to), and on the right its meters and at most
  two icon actions. A Session's page shows its Idea's chip face as the name (its Flow's dot, its
  title, its marks), "Build stage · alpha" under it as the Idea's sheet says it. Its view switch,
  Chat and TUI in words, floats in a pill at the top right just under the TopBar, the same place
  in both views and on every Device, below any notice, and goes with the TopBar while the
  keyboard is up; the chosen view's fill glides to the other (ADR 0069, ticket 814). Nothing sits
  under the Compose field or the key row, and the key row keeps its space under the Chat view, so
  a switch never resizes the Session (ticket 262). The page title is `(n) Place · k-factory`, where n counts the
  Sessions Waiting or with a Bell across every Workspace, with no prefix at 0, and the Place is
  what the place's heading names: Home, the Workspace, the Idea (its sheet, Recover, a past
  conversation, its Session), Workspace settings, Settings, the Stage, Design; a Workspace
  Session's page, Skills setup (ticket 453). A Session's TopBar ends its title with the chip's
  Waiting or Bell icon, named in words; a Bell clears as the page views it, so it shows Waiting.
- **Sections of a long page.** A page the Owner comes to for one of many sections (the Design
  page) gives each section an address by its number, and its heading links to it. A Sections index
  of rows opens the page, each a link, under its part, with a filter (2, "Going into one of many
  things"; 3.11). The index flows with the page, with no scroller of its own (2.4): a filter
  shortens it, and what was below glides up (1.6, rule 4). The page's sticky bar has a Sections
  link back to it, and its Light and Dark cross-fade the page (1.6, rule 6). Going to a section
  replaces the address, so Back and Up still leave the page in one step; the browser's own smooth
  scroll takes it to where the page's content starts (`scroll-padding-top` under the bar), or as
  far as the page goes for the last sections, and goes there at once under reduced motion: a
  page of sections is the browser's own kind of navigation (issue 759). Never a Select.
- **Reach.** Settings opens from Home's TopBar; a Workspace's settings from its own. A rare job
  sits one level down, never off the phone (4).
- **A next step lands on its row** (ticket 852). A line that says what to do next, and where
  (Home's Sessions tile: "Your turn on 1"), is a tap that lands on that row in the same page: no
  address and no history entry, since nothing opens. Unless the row already shows whole below
  its `scroll-margin-top`, `landOn` moves the row's own scroller to put the row's top there: 12
  px under the TopBar, and under the TopBar's notice while one shows (PageMain's room,
  `--notice-room`); it glides, at once under reduced motion (1.6, rule 8). It never uses `scrollIntoView`, which on an
  iPhone can move the page's own viewport and the TopBar with it. The row then shows one
  highlight, the `land` class: a layer behind its content in the Attention tint
  (`status-attention-muted`) runs for three `reveal`s on its curve: it fades in over the first
  fifth, holds to three fifths, and fades out, by opacity alone, so under reduced motion it is
  the same fade, in place. The row's first control takes the focus.

### 3.2 Status and notices (17, 18, 24)

| Information                  | Lifetime                                                               | Attention                                                                        | Carried by                                                                                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session Waiting or Bell      | Until answered or seen                                                 | Glanceable, rolled up                                                            | Icon on the chip and its Session's TopBar; a count in words on the Flow tab, card and Home (3.8); page title (3.1); Waiting's Alert over the Chat view                                                   |
| Session running              | While it runs                                                          | Ambient                                                                          | Live dot beside the chip's title                                                                                                                                                                         |
| Session Working or Your turn | While it runs                                                          | Ambient                                                                          | The Live dot's ripple and the Live light along its TopBar while Working, resting on Your turn; the words in its TopBar's subtitle, and the one badge trailing the sheet's Session row (#354, ticket 836) |
| Session Exited or Stopped    | Until carried on or closed                                             | Ambient on the chip; a notice on its page                                        | One Alert with Carry on and Close                                                                                                                                                                        |
| Terminal reconnecting        | Seconds                                                                | Ambient                                                                          | Reconnecting's badge, with its Spinner (2.2)                                                                                                                                                             |
| New turns while reading back | Until the Owner reaches the end                                        | Glanceable                                                                       | Go to latest's accent dot, soft glow and name ("Go to latest, new turns below"); one polite status, "New turns below" (3.8)                                                                              |
| Host unreachable             | While it lasts, after a second's grace                                 | Notice, not dismissible; outranks every other notice                             | Alert (attention) under the TopBar, with the data's age, announced by one status region; with nothing loaded, Retry (ADR 0040)                                                                           |
| GitHub read status           | While it lasts                                                         | Ambient; attention on trouble                                                    | Status line (a muted row with an icon, `role="status"`) under the TopBar                                                                                                                                 |
| A failed action              | Until fixed or dismissed                                               | Situational, at the control (3.10)                                               | Callout, input kept                                                                                                                                                                                      |
| An action that worked        | None                                                                   | None                                                                             | The result itself                                                                                                                                                                                        |
| An irreversible choice       | A moment                                                               | Blocking                                                                         | AlertDialog naming the item                                                                                                                                                                              |
| Context fill, per Session    | Each turn                                                              | Ambient; attention ("Filling up") from 15%, danger ("Start fresh soon") from 25% | Meter in the Session's TopBar; ticks in its row in the Idea sheet (ticket 838); on the chip from 15%; ticks beside a Route that continues the Session, where it decides Continue or Fresh                |
| Plan usage, account-wide     | Each turn                                                              | Ambient; attention from 75%, danger from 90%; a notice when a Session is limited | Home's Plan usage tile (3.8); Meter on the Workspace TopBar; on the Session page in the context meter's popover, and in its TopBar from 75%; Settings                                                    |
| A failed Update              | Until the next good one                                                | Notice on Home                                                                   | Alert in the danger colour, `role="alert"`: an Update is work that failed                                                                                                                                |
| An offer to set something up | Until done or dismissed; a dismissal is kept per Workspace on the Host | Notice at the lowest urgency: any other notice outranks it, and it never blocks  | Alert (`role="status"`) with one primary action and Not now; the same action stays in the place's settings sheet                                                                                         |
| Moves, Sessions, endings     | For good                                                               | On request                                                                       | History in the Idea sheet                                                                                                                                                                                |

One page notice shows at a time; the most urgent wins and the rest wait. Host unreachable
outranks them all, on every page. On the Session page, its own end (Stopped, Exited, or Closed from elsewhere) outranks a lost
conversation, which outranks Waiting's notice over the Chat view, which outranks Limited,
since Waiting needs the Owner and Limited goes by itself (ticket 174). On Home, a failed
Update outranks Limited for the same reason (ticket 176). A failed action's Callout floats at its
control and doesn't count against that, and neither does Go to latest (3.8). Context fill is
the share of the model's whole window (`total_input_tokens` over `context_window_size`), the
same for every model. Plan usage's words
are "Nearing the limit" from 75% and "Limit soon" from 90%; on the Session's TopBar, beside
context fill, it shows short, as its icon and number, the stated exception to 1.7's rule (ADR
0039); on a phone, context fill then shows short too, so the Idea's name keeps its room (ticket
262). The Limited notice ("Limited until 14:20") is in the attention colour, since work waits
rather than fails, and goes by itself once the reset time passes. An offer to set something up
is drawn in the neutral colours, since it needs nothing from the Owner soon (1.1). While it asks
on a board with no Ideas, its action is the view's one default and the board's own create waits
as an outline Button (3.4); once the Owner has started it and it runs, the same box says so
("Skills setup is running") with an outline Open Session in place of its action and Not now, its
two faces sharing one grid cell so nothing shifts as the words change (1.6, rule 3); once done,
the place's settings sheet says so in a quiet line with `CircleCheck` (ticket 355). Ambient
notices use `role="status"`; only failing work uses `role="alert"`. The Alert is `role="status"`
unless told otherwise, so a notice is never an alert by forgetting, and only a danger Alert says
`role="alert"`. Every notice has one anatomy: an icon, a title, then its words and actions; one
it can dismiss has an X at the target size, labelled "Dismiss". No status region sits inside
another (ticket 478, `test/notices.test.ts`).

A notice that arrives after a page has drawn slides in over the top of the content rather than
pushing it down (1.6, rule 3), and only fades as it goes. While it shows, the page's scroll area
has room at its top as tall as what the notice covers, scrolled past as it arrives so nothing
moves, and the Owner can scroll what it covers out from under it; as the notice goes, content
scrolled into that room glides back up to its place at `open` (a cross-fade under reduced
motion) before the room goes (ticket 227). While the Host can't be reached, the
page's own notice, Waiting's over the Chat view included, fades away and comes back once the
Host answers. On the Session page this also keeps the terminal, and so the Session, the same
size. Meanwhile each action that needs the Host waits for it and says so in its own box (3.3).

### 3.3 States (6)

Every list, page and panel specifies:

- **First run:** what the place is for and the one action that starts it (Home: add a Workspace).
- **Empty:** why it is empty and what fills it (an empty Idea queue offers Add Idea). A first run
  or an empty Pipeline may carry an illustration and a Display title (1.2, 3.12); nothing else
  does.
- **Loading:** a Skeleton where the layout is known, a Spinner in place otherwise; nothing under
  1 s.
- **Partly loaded or offline:** what is shown stays, marked with its age; actions that need the
  Host say so beside them. While the Host notice shows, each is off and keeps its words, which
  rise a little as "Waits for the Host" fades in under them inside its own box; an icon button's
  icon becomes `ServerOff`, and beside a field the line sits at the field's end; a field or
  choice that saves on its own says it at the end of its label's row (3.4, ADR 0041). Text left
  in such a field meanwhile is held on the Device and saved once the Host answers, over any
  value another Device saved meanwhile (ADR 0050).
- **Failed:** what happened, in plain words, and the next step (Retry, or where to look).
- **Finished:** the result and what comes next (an Exited Session offers Carry on; a Done Idea
  offers a Move back).

### 3.4 Actions, confirmation and undo (9, 21)

- One default Button per view at most: the action the view is for. A view whose only next step
  is optional (a Build sheet's Route to Retro, 2) has none.
- An undoable action happens at once and shows its result. Optimistic only where the result can
  be rolled back on failure, and the rollback shows a Callout (3.10).
- A confirmation names the item in its title (`Delete “Dark mode”?`), says the consequence, and
  labels its buttons with what they do (`Delete Idea`, `Keep it`). It stays open until the
  request lands and shows a failure inside it.
- A busy control is off at once and tells a screen reader it is on its way (`aria-busy`). After
  1 s a Spinner shows, and nothing moves: a text button's leading icon gives its place to the
  Spinner (Carry on's `RotateCcw`), a text button with none shows it just before its words, which
  stay, an icon button's icon turns into it, and a picker whose pick acts turns its chevron into
  it (Move to, a Stage's place). A menu item's request shows on the menu's trigger, since the menu
  closes on select: Close Session turns the Session's More into the Spinner (ticket 840). Busy is
  never tied to hover, so it shows the same under a finger. Of a group that shares one request, such as an Idea's Routes, only the
  one pressed spins; the others are off. What the Owner typed stays. A wait whose layout is known
  shows a Skeleton of it after 1 s instead (2.2).
- A control whose action needs the Host is off while the Host can't be reached, and says it
  waits for the Host (3.3); it is never left to fail. What only the Device does stays live.

### 3.5 Forms and saving (8, 21)

- Editing an existing thing saves on its own: text on blur or Enter, choices on change. No Save
  buttons, so every edit behaves the same. A failure keeps the text and shows a Callout on the
  field (3.10).
- Creating a new thing is a Dialog or an inline form with one Button that names what it makes: the
  default where creating is what the view is for (Add Idea on a board, a Dialog's own action), an
  outline Button where the view is for something else (New Stage under Settings' Stages, New
  Route in a Stage's editor), since a view has one default (3.4). It clears only once the thing
  exists.
- A text field that is being typed into is a draft: the device keeps it until it is saved or
  sent. One left while the Host can't be reached is held on the device and saved once the Host
  answers (ADR 0050).

### 3.6 Direct manipulation and gestures (20, 23)

- **Drag** is how an Idea Moves. A touch holds for 300 ms (a buzz says it lifted), the chip rides
  above the finger and says what the drop will do, reachable Stops light in the Flow's colour,
  with a soft glow in it behind them (3.12), and the rest dim. Dropping where nothing happens puts it back. The lift, the drop into its slot and
  the return all animate, and the chip never reappears where it came from (1.6, rule 7).
- **Every drag has a tap:** the Idea sheet's Routes and Move to do the same Move.
- **A divider** (shadcn's Resizable) sizes two places shown side by side on a wide screen: the
  Pipeline beside a Session (Storyboard 2). It drags under a mouse and moves with the arrow keys
  once focused; each place keeps a size it stays readable at, and the Device keeps what the Owner
  set (3.9). A phone shows one place, so it has none.
- **A Move that opens a Session takes the Owner to it**, wherever it started, because sending its
  Prompt is the Owner's next step (2). Back returns to where the Move began.
- **Long-press** means drag, nothing else. **Swipe** scrolls, and closes a bottom sheet
  downwards: a phone's sheet is shadcn's Base UI Drawer (ADR 0055), and a swipe down closes it
  as Close does, leaving nothing in history; a swipe that starts in content scrolled down
  scrolls it first. A closing sheet takes no touch while it slides away, so a tap meant for
  what it uncovers lands there at once (issue 553). **The phone's Back gesture** is history Back.
- **Keyboard** on a fine pointer: shortcuts for the frequent jobs, listed in Settings, always
  with a visible control too, which names its key in `aria-keyshortcuts` (#186). A single letter
  each: **U** Up, **N** the next Session that needs the Owner, **V** a Session's other view,
  **C** the capture; Enter opens a focused chip. None acts while a field or the terminal has the
  focus, while a dialog, sheet or menu is open, or with Ctrl, Cmd or Alt held.

### 3.7 Agent transparency (3, 7)

| Question           | Answered by                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is it doing?  | The chip's state, the Session's TopBar and its live view                                                                                            |
| What does it need? | Waiting or Bell, and its question at the top of the Chat view                                                                                       |
| What did it do?    | The latest reply on the Idea sheet, the Chat view, History, Tickets, the branch and PR                                                              |
| How do I step in?  | Close Session, Carry on and a Move back: on the Session page and the Idea sheet's Session row; Recover at the foot of the Idea sheet, beside Delete |

### 3.8 Collections

- Ideas show in their order; Stops count their Ideas; Done folds away and the device remembers.
- **A long scroll area fades at its foot** (ticket 858), so more below shows: a sheet's body,
  phone and wide, the folder picker's rows (3.11) and Recover's Changed files. The fade is the
  smaller of 12% of the area and 40 px, one utility, `scroll-fade`, a mask and no script. Where
  the browser drives an animation by scroll (an iPhone from Safari 26) it clears over the last
  40 px of scroll, and an area that doesn't scroll has none; elsewhere, and under reduced
  motion, it is a static fade. The Chat view's transcript has Go to latest instead, and a page,
  a picker's list and the TUI view's terminal end without one: a page's foot holds its last
  button, and a picked option sits at a list's foot.
- A Workspace card shows what needs the Owner first, then its counts: one line under its name,
  "1 Waiting · 1 Bell", each count of Sessions with its icon (1.7) in the Attention colour, and
  no line when nothing needs the Owner (ticket 452). A Flow tab ends with the same words for its
  line. A phone's board opens on the address's tab, else the line with a Session Waiting, else
  one with a Bell, in the board's order, else the line that moved last; it never switches by
  itself once open (ticket 452).
- Under its counts, a card says what moved since this Device last showed the Workspace, in the
  Caption style (1.2): "Since you last looked: 2 Moves, 1 Idea Done, 1 Session Exited". It counts
  Moves of its Ideas (into Done counts as Done, not planned as a Move), its Ideas' Sessions
  started, and those that Exited or Stopped; Closed is the Owner's own act, and Workspace
  Sessions are left out. A look is what the Device saw, stamped by the Host (the newest Move and
  Session start and the running Sessions), never its own clock. Home and a board take a look
  after each draw while the page is visible, so what moved while the phone was locked shows when
  it comes back. The words are counted once a visit and held, so nothing shifts under the Owner
  (1.6, rule 3); with nothing moved, or on a Device's first visit, there is no line. On the
  first draw only (rule 11), after the card has risen, each moved Idea's dot glides from its old
  Stop to its new one (`decor-glide`); under reduced motion it fades in where it is (rule 8).
  The board says nothing of it (ticket 350).
- A phone's board gives a tab only to the Flows with work (an Idea on it not Done, or a Session
  that needs the Owner) and the Flow shown, in the board's order, as many as fit its width; the
  board measures them. Short of room the shown Flow keeps its tab first, then a Flow with a
  Session Waiting, then with a Bell, then the busiest. Every other Flow is a row under More, an
  `Ellipsis` icon Button at the row's end opening a DropdownMenu of 44 px rows, each the Flow's
  dot, name and count; picking one shows its line as a tab does, a step with its `?flow=`, and
  gives it a tab while shown. When a Flow under More needs the Owner, as a Bell on a second Flow
  does on a 390 px iPhone, More says so: its Button shows what needs the Owner under it in words,
  the attention icon and count beside the `Ellipsis` ("1 Bell"), and its name says it too
  ("More Flows, 1 Bell"), so nothing that needs the Owner hides in a closed menu (principle
  17, issue 535). A tab comes and goes with no motion of its own, and More holds the
  row's end, so a tab added at the end moves nothing (ticket 499). On a wide screen the lines
  with work come first and the empty Flows fold under one row, "Empty Flows" and their count,
  folded until opened and remembered per Workspace (ticket 500).
- Home opens on **Needs you**, full width above the cards: one Item row per Session that needs
  the Owner across every Workspace, Waiting first, then an Idea's Session that Exited or Stopped
  by itself, then a Bell; within each, Home's order of Workspaces, then the oldest Session. A row
  is the Idea's chip face (Flow dot, title, the attention icon with its words for a screen
  reader, or `Exited` or `Stopped` in words) over "Grill stage · alpha", and its action's word at
  its end, the whole row its target and pressing in as a whole: Answer for a Waiting Session (the
  TUI view, ADR 0035), `Carry on…` for one that ended by itself, else Open Session. The top
  row's Button is Home's one default Button (3.4, ticket 874), the rest outline or secondary, and a create control on Home steps back to outline while a row shows.
  With no rows, one calm line: "Nothing needs you." The rows rise in with the cards, first, on
  the first draw only (tickets 471, 472).
- Under Needs you, Home has two tiles in one row, the numbers the Owner checks first (ticket
  839): **Plan usage** and **Sessions**. Each is a quiet block (ticket 851): a `Card` on the
  muted fill, `shade-band`, with no border and no shadow, at `rounded-lg`, one step inside the
  cards beside it (1.5), all from one class string, `TILE`. It holds a dot and its label as a
  caption, the dot in the colour the number speaks (the plan's Meter level; Live while any
  Session runs, else grey); its number as a `Figure` at the Display size, `text-display`, in the
  Data face (1.2, 1.8); under it a status word from the number's bands, at medium weight, in the
  foreground or its level's colour; and one muted line, kept two lines tall, that says what the
  number means now (4), its figure in ink (1.8). The plan's word comes from its Meter's lines:
  "Room left" under 75%, "Nearing the limit", "Limit soon", or "Limited" while it is.
  Sessions' is the state it counts: "Working", "Your turn" or "None running", so the label
  names what is counted and the word its state. Plan usage shows the fuller window and its
  Meter; its line reads the pace so far from the one reading: "5h limit by 16:40 at this pace" when a window would reach
  its limit before it resets (the one that reaches it first, shown or not), else "Lasts until it
  resets at 14:20", or only "Resets at 14:20" while Limited or under a tenth of a window in. The
  whole tile opens the plan's detail in a Popover (2.1), as the Workspace TopBar's meter does;
  Home's TopBar has no plan meter. Before a reading, or on a plan with no limits, its slot stays
  unseen, so its arrival moves nothing (1.6, rule 3). Sessions counts the running Sessions at work
  of those not Finished ("**2** of 3"), its line "All at work", "Your turn on 1" or "Nothing at
  work". While any is the Owner's turn, its line is its target and lands on that row
  (ticket 852, 3.1): the first Needs you row whose Session it is, else the card of the first
  Workspace holding one; otherwise it opens nothing. Two columns at every
  width, so on a wide screen the tiles line up with the cards; they rise one stagger step after
  Needs you.
- A create action sits under its list, in the thumb's reach (19).
- On a one-column board (a phone, or the panel beside a terminal) the Idea queue is one
  full-width well, `shade-inset` at radius 10 px: its pill and count on top, its one drag line
  (ticket 176), its chips at full width, flat on their borders, and the add form under them. Past five Ideas it shows the last five
  in its order and folds the older ones above them; a ghost `Show all N` under the chips opens
  them in place and `Show fewer` folds them, a Collapsible remembered per Workspace. A new Idea
  fades in just above the form as the oldest shown one fades into the fold, so the form stays
  under the thumb and the Flow tabs on the first screen; opening and folding glide (1.6). With no
  Ideas, the empty picture sits above the form, where the first chip will go. The whole well
  takes a dropped chip, folded or not (ticket 259). From 1024 px it is the same well spanning
  the board above the Metro lines, its chips in rows of cells at least 14rem wide, the fold's
  button under them, and the add form at most 36rem wide, so its field (at least 20rem) shows
  `Drop an Idea…` and a typical title whole (ticket 361).
- A long list read back from its end (the Chat view's turns) loads its older part a page at
  a time as the Owner scrolls within a screen of it, into a slot of fixed height at the top: a
  Spinner there after 1 s, or what failed and Try again. What the Owner is reading stays where
  it is as a page lands above (1.6, rule 3), kept by the app, not the browser, which an iPhone
  doesn't do.
- Such a list grows live at its end (the Chat view as Claude Code writes). At the end, within
  about a line (24 px), the view follows: each new item fades in and the list glides up to show
  it by transform at `open` (1.6, rules 1 and 4). A glide already running retargets rather than
  restarts, and an item that grows makes one glide per frame. Under reduced motion the move is a
  cross-fade at `close` (rule 8). Anywhere else what the Owner is reading stays put: it never
  pulls the Owner back down (ADR 0045).
- Away from the end, **Go to latest** floats at the bottom right over the list, 12 px in and
  above the line over the field, pushing nothing (rule 3; principle 19): an outline Button, a
  pill at target size, with `ArrowDown` and its words (1.7). It shows once the end is more than
  half a screen away, or once something new lands below while the Owner is away from the end,
  and then carries an accent dot and a glow, a `decor-glow` layer in `primary`, not a shadow
  (3.2, ticket 835). It rises a few pixels as it fades in at `open`
  and fades out at `close`. A tap glides to the latest turn when it is within two screens and
  cross-fades past that (out at `close`, in at `open`), and the view follows again. A Send that
  works does the same, so the Owner's message lands in view. A message that wrapped grew the
  Compose field a line or more; as Send clears it the field gives that height back by a glide at
  `close`, its form and Go to latest, which rides on its top edge, sliding down together by
  transform, so nothing jumps (rules 3 and 4, `glideThrough`, ticket 428).
- A fold the Owner opens or closes keeps its line under the thumb and grows or shrinks
  downwards (rule 3); where the end comes up to meet a closing fold, the list glides there.
- The list's foot always keeps room for the line over the Compose field (ADR 0035), so it never
  covers the last words and nothing moves as it comes and goes (rule 3).
- The Chat view reads as a conversation (ADR 0045): the Owner's messages sit on the right,
  at most 85% wide, in a bubble (radius 10 px) tinted with a gradient of `decor-blue` mixed into
  `background`, 8% at one corner and 14% at the other (within the wash alpha, 1.1), under a
  hairline of `decor-blue` at 30%; its words are `foreground` and its links `decor-blue` drawn 20%
  towards `foreground`, so both reach 4.5:1 on either tint. Links in Claude's items are `link`. Claude's items sit on the left at full width, folds neutral. Turns are
  20 px apart with no rule, items 8 px apart, and each new item rises 8 px as it fades in at
  `open` (only fading under reduced motion).
- Each of the Owner's messages has a ghost **Copy** Button beside its bubble, at its foot, and
  each of Claude's replies has one under it on the left, and each code block under it on the right
  (ticket 681), so the Owner's turns grow no taller on a short screen: always shown, since a
  phone has no hover. A tap says **Copied** with a tick for a moment, the words fading in place
  at `open` in a cell as wide as the longer, so nothing moves; a refusal is a Callout (3.10).

### 3.9 Continuity (15)

Each device remembers, per place: the Flow tab, what is folded, and drafts. The URL carries the
rest, so a link opens the same place on any device.

The Chat or TUI view is the exception: one choice for all of a device's Sessions, the
last one the Owner tapped. Before any, a phone opens the Chat view and a wider screen the
terminal. Settings' tab is one choice too: Settings opened with no tab in its address opens on
the tab this device picked last, Pipeline the first time, and names it in the address (ticket
359). A Session that has just opened with its Prompt typed in and unsent opens in the
terminal, where the Prompt is, without changing the choice (#146, ADR 0034).

**Where it lives.** The Owner allowed it: browser local storage may be used, within reason, for all of these convenience features that need temporary storage.

- State that is one device's own, for convenience, and can be lost without harm lives in the
  browser's localStorage: Compose drafts per Session, the Add Idea draft per Workspace until
  the Idea exists, edits held while the Host can't be reached until they save, which Done
  stops are open per Workspace and Flow, whether a wide board's empty Flows are open per
  Workspace, whether a phone's Idea queue is open per Workspace, Settings' last tab, which Idea sheet folds are folded, the last view, a scroll
  place, a notice dismissed on this device, the last look at each Workspace (3.8). Anything durable or shared between devices stays on the Host or
  GitHub (a Workspace's dismissed offer, 3.2, is on the Host).
- Every key starts `k-factory.`, and every value is stored with the version of its format;
  a new version still reads the old one, so nothing the Owner chose is lost to an update.
- Each value has a size bound (`DEVICE_VALUE_MAX_CHARS`; drafts have their own,
  `COMPOSE_DRAFT_MAX_CHARS`, `IDEA_DRAFT_MAX_CHARS` and `HELD_EDIT_MAX_CHARS`). Past it the value is kept for the page only, never left stale.
- A value goes when what it belongs to goes: a Session's draft and Smart typing choice once
  the Session is gone, a Workspace's Idea draft, open Done stops and last look once the Workspace (or that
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
  an × labelled "Dismiss", at the popover's level, `shadow-floating` (1.5). It floats over the
  page and pushes nothing. It opens below its control, or above it when there is no room. It never
  takes focus, so typing goes on, and its text is a `role="alert"` live region. It goes away when the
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

### 3.12 Decoration (24, 26, 27, 29)

The finish on every job (ADR 0046): the Owner's "pizzaz", inside Primer's colours and density,
Geist, and light and dark. Decoration is the one thing on screen that means nothing, so it goes
only where it can't be read as meaning.

- **Where it goes:** surfaces. Page backgrounds (Home's wash), a tappable card's or chip's hover
  and press, a sheet's header, the TopBar's hairline, an empty state's illustration, and the
  first draw of a page or sheet. On the Pipeline, a Metro line draws in on its first draw, the
  Flow tabs' underline slides to the picked tab in its Flow's colour, and reachable Stops glow
  during a drag (ticket 241). An Idea chip lifts under a mouse and presses down from the first
  touch; once a hold lifts it into a drag it lets go of both, and the lifted chip starts from the
  pressed pose (3.6, ticket 242). The Idea sheet opens in its Flow's colour, a wash across its
  header (Decor blue in the Idea queue, Done or on no Flow), and the sections there when it
  opens rise in once it has slid up, each at its own step in the sheet's order (ticket 243).
  A Workspace card on Home pictures its Pipeline under its counts (`PipelinePicture`, ticket
  247): a line per Flow that holds one of its Ideas, the Idea queue's dots at the start, Done at
  each line's end, in a box of fixed height so a line coming in moves nothing. A Move glides the
  Idea's dot to its new Stop; a Missing Workspace has no picture.
- **Two empty states carry a picture** (3.3, ticket 248), each in EmptyMedia over a Display
  title: Home's first run, a folder becoming a Metro line over Home's wash ("No Workspaces
  yet"), and a new Workspace's Pipeline, an empty line waiting for a chip under the Idea queue's
  add form, where the first chip goes ("No Ideas yet", "Drop an Idea in the queue to start its
  Flow."; the add form is its one action). Lines that carry a shape are `muted-foreground`, at
  3:1 over what lies behind them; a surface is `background` or `card`, and Decor shows only as a
  wash, never stacked on Home's. A picture draws in once as it is first drawn, its pieces a
  stagger step apart, and fades in under reduced motion. The first Workspace or Idea takes its
  place with a fade: on the board it is a gliding piece, and on Home it fades out of the flow
  (`decor-leave`) while the list fades in. A Workspace with no Ideas keeps its card's empty
  picture space on Home: a card isn't an empty state.
- **A meter marks its lines and glows once as a reading crosses one** (ticket 245). Its lines
  are 2 px ticks in `muted-foreground` on its track, at 3:1 in both Appearances and in WebKit
  (a 1 px tick half a pixel off drew faint there, ticket 510), under its fill,
  so the next line ahead is the one in view. Its fill brightens towards its tip within its
  level's colour (the same colour lighter in OKLCH, chroma and hue kept), so the level's colour
  is still the one it shows. In a TopBar, a reading that rises past a line glows once
  (`decor-glow-once`) in the new level's colour; a first reading, a page that opens past a line,
  a reading within its level and a fall don't. The number changes as it did (ADR 0039), and the
  compact plan meter doesn't glow. Inline in a row, a meter draws as ticks (ticket 838): seven,
  the bar's 40 px slot at one per 6 px, so a row is no wider for them. A lit tick is 3 px by
  12 px with rounded ends in its level's colour; an unlit one shrinks to a 3 px dot in the
  track's colour, so the lit part reads as a quantity. Ticks carry no line marks, no brightening
  and no glow. No meter animates its fill, ticks or bar: it changes with the number beside it,
  which stays exact, and the glow on a rising crossing is a meter's one motion.
- **Every TopBar ends in a gradient hairline** (`decor-hairline`, ticket 244): its 1 px border is
  the border colour at both ends and a Decor tint, blue into cyan, through its middle, drawn as
  a border image so the bar keeps its size; its place name is the Title (`text-title`). On a
  Session's page, while the Session is Working (the Live dot's rule, #354), a short Live
  highlight with a soft glow at the wash alpha travels along it (`decor-light`). It fades out at
  `close` as Claude Code hands the turn back, or the Session waits, rings, is Finished, exits or
  is stopped, travelling on until it has faded, and fades in at `open` as it works again. It rests while the page is
  hidden and isn't drawn under reduced motion. Notices under the TopBar float below it as before.
- **A Working Session's dot ripples** (`LiveDot`, ticket 242, #354): a Live ring scales out of it
  while Claude Code works on a turn and needs nothing from the Owner, and the dot rests, still,
  once the turn is handed back. Every ripple keeps the document timeline's
  clock, so several pulse together. Finished keeps its still ring; Waiting and Bell keep their
  icon and a still dot (18). A later place that shows a running Session's dot uses `LiveDot`.
- **Settings' sections rise in on its first draw** (`SettingsSection`, ticket 246), each at its
  place on the page, a step apart, and their titles take the Heading style. A save, a refresh
  from the Host or a Stage's editor opening and closing starts nothing. Nothing else there is
  decorated: Configure is rare and at a desk (4), so Settings stays the densest page. Its Tabs'
  underline slides to the picked tab at `open` as the Flow tabs' does, in `foreground` rather
  than a Flow's colour: that is motion saying where the pick went (1.6, rule 1), not decoration,
  so it holds here too.
- **Where it never goes:** marks (dots, icons, badges, status text, counts, a chip's border), page
  notices, Callouts, AlertDialogs, the terminal and the Chat view, beyond the accents ADR 0045
  gave it (the Owner's message bubble takes its tint from Decor blue, 3.8). A Waiting Session gets
  no new motion (18). The list holds for shadows and shades (1.5) as it does for washes and glows:
  no elevation or shade on a mark, a page notice or the terminal, and none that stands for status,
  selection or focus. What floats (a sheet, Dialog, AlertDialog, Popover or Callout) keeps the
  level 1.5 gives it, and no more.
- **Meaning colours keep their jobs.** Live may move only where it means Working (a
  Working Session's dot's ripple, the light along a Working Session's hairline; ADR 0059). A
  running Session whose turn is the Owner's keeps its dot, still: a handed-back turn gets no
  new motion either. A glow in a meaning colour marks a
  moment that already means something, then rests (1.5).
- **Words still carry it.** A picture (an illustration, a Pipeline miniature) is `aria-hidden`
  and says nothing the words don't.
- **Text over decoration reads:** 4.5:1 at its worst backdrop pixel, in both Appearances.

The building blocks, in `web/src/index.css` and `web/src/decoration.ts`, so a surface applies
them rather than writing its own:

| Name                                     | What it is                                                                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `decor-blue`, `decor-cyan`, `decor-pink` | The Decor hues (1.1); `bg-decor-*` and friends in Tailwind                                                                       |
| `decor-wash-alpha`                       | The most a Decor hue may show over a surface (1.1)                                                                               |
| `motion-reveal-duration`, `-easing`      | The `reveal` token (1.6)                                                                                                         |
| `decor-wash`                             | A wash fading down from the top in `--decor-wash-colour` (Decor blue by default) at the wash alpha                               |
| `decor-rise`                             | Rises 8 px and fades in at `reveal`, after `stagger(index)`'s delay; a fade at `close`, all together, under reduced motion       |
| `decor-grow-x`, `decor-grow-y`           | A line draws in along its axis at `reveal`, after `stagger(index)`'s delay; a fade under reduced motion                          |
| `decor-lift`                             | Lifts 1 px at `close` under `(hover: hover)` and fades its `decor-glow` in; a colour change under reduced motion                 |
| `decor-press`                            | Presses 1 px down at `hover` on a coarse pointer, while `:active` or `data-decor-pressed`; a colour change under reduced motion  |
| `decor-glow`                             | The glow layer: an `aria-hidden` child, in `--decor-glow-colour` (Decor blue by default); shown by a lift, or by `data-on`       |
| `decor-glow-once`                        | Glows once, in and out by opacity, in `--decor-glow-colour`                                                                      |
| `decor-ripple`                           | A ring in `--decor-ripple-colour` (Live by default) that scales out and fades, a 2 s loop                                        |
| `decor-drift`                            | A slow drift by transform, a 20 s loop, for a wash layer larger than its place                                                   |
| `decor-travel`                           | A light that travels along its layer by transform, a 3 s loop                                                                    |
| `decor-hairline`                         | A TopBar's lower border as a gradient: the border colour at its ends, a Decor tint through its middle                            |
| `decor-light`                            | Holds a `decor-travel` light in Live along a hairline; fades in at `open` with `data-on`, out at `close`; not drawn when reduced |
| `decor-glide`                            | A picture's piece glides to a new place by `translate` at `open` and fades at `close`; only fades under reduced motion           |
| `decor-appear`                           | What a picture gains after its first draw fades in where it lands, at `close`                                                    |
| `decor-leave`                            | What leaves a place fades out at `close`, drawn out of the flow so what takes its place moves nothing                            |
| `useFirstDraw()`                         | True on a page's or sheet's first draw until its entrance has run, then false for every re-render                                |
| `stagger(index)`                         | The style that delays an item's entrance by its place, 40 ms a step, six steps at most                                           |
| `{ after: "open" }`                      | Given to `useFirstDraw` and `stagger`, an entrance waits for a sheet's open first: the Idea sheet's sections                     |
| `usePauseWhenUnseen(ref)`                | Pauses the loops on and in an element while the page is hidden or it is off-screen (`data-decor-unseen`)                         |
| `pressHandlers`                          | Hold `data-decor-pressed` while a finger or pen is down, since a phone shows `:active` late; `ButtonCard` has them               |
| `usePresence(shown)`                     | Keeps what goes on the page for `close` as it leaves (`leaving`), then `gone`; draw it with `decor-leave` while it leaves        |

Every loop also stops under reduced motion, wherever it is, save the Skeleton's pulse (1.6, rule
2) (`test/motion.test.ts`).

## 4. Voice and tone (28)

- **Words:** `GLOSSARY.md` is the vocabulary. Never "terminal" for a Session, "restart" for Carry
  on, "ended" for Exited, Stopped or Closed, or "Mac" for the Host.
- **Buttons:** a verb, up to four words, naming the result: `Start Session`, `Carry on`,
  `Delete Idea`. One word is enough where the verb alone names it, as `Retry` does for a read
  that failed (3.3). Never "OK", "Submit" or "Yes".
- **Case and punctuation:** sentence case, with glossary nouns capitalised. Labels, status lines
  and titles have no full stop; sentences do. A group label is drawn in capitals by its style
  alone (1.2); its words stay sentence case, so a screen reader and a search read them as words.
- **The Owner is "you"**; k-factory doesn't say "we" or "I".
- **Errors:** what happened, then what to do: "Couldn't save the title. The Host can't be
  reached; it's kept here until you try again." No codes, no blame, no exclamation marks.
- **Empty states:** what goes here and how to add it.
- **Time:** relative within a day ("3 min ago"), then the date and time; reset times as clock
  times ("until 14:20").
- **Numbers:** percentages as whole numbers; counts as digits; tokens in short ("84K"); a
  reading's denominator and unit muted (1.8). A number the Owner checks first carries one muted
  line that says what it means now, not what it is ("Lasts until it resets at 14:20", "Your turn
  on 1"; 3.8).
- **Tone:** calm and direct when all is well, plainer still when something fails. No humour in an
  error.

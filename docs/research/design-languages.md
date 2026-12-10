# How design languages define themselves

Research for a k-factory design language: the named vocabulary that expresses `docs/ux-principles.md`. Primary sources only (each system's own site or repo), read on 2026-12-10. Where a page could not be read, it says so.

## Sources that could not be read

- **m3.material.io** returns only "This website requires JavaScript" to a fetch, for the home page, [Design tokens](https://m3.material.io/foundations/design-tokens) and [Color roles](https://m3.material.io/styles/color/roles). No cache or mirror was used. Material 3 is described below from Google's own Material 3 web implementation, Material Web ([material-web.dev](https://material-web.dev/theming/material-theming/), repo [material-components/material-web](https://github.com/material-components/material-web/tree/main/docs/theming)), which is the official code, not the guidelines site.
- **developer.apple.com/design/human-interface-guidelines** pages also need JavaScript, but each page links its own Markdown version (`….md`), which was read.
- **fluent2.microsoft.design**: the home page fetch showed only the component and get-started navigation; the design-language pages were found by search on the same domain and read one by one.

---

## 1. GitHub Primer

**Layers.** Primer's Product UI is split into Foundations, Components, UI patterns and Primitives (tokens) ([primer.style/product](https://primer.style/product/)).

- _Foundations_ are "the fundamental parts of the design system that underpin all GitHub interfaces, such as color and typography" and list Color usage, Content, Icons, Layout, Responsive and Typography ([Foundations](https://primer.style/product/getting-started/foundations/)). Motion and spacing are not Foundations pages; motion sits under CSS utilities and size under Primitives (same page).
- _Primitives_ document Color, Size, Typography and Token names ([Primitives](https://primer.style/product/primitives)).
- _UI patterns_: Data visualization, Degraded experiences, Empty states, Feature onboarding, Forms, Loading, Navigation, Notification messaging, Progressive disclosure, Saving ([primer.style/product](https://primer.style/product/)).
- _Content_ (voice) is a Foundation ([Content](https://primer.style/product/getting-started/foundations/content/)).

**Token tiers and names.** Three tiers: _base_ ("map directly to a raw value", e.g. `base-size-4`, `base-color-green-5`), _functional_ ("global UI patterns", e.g. `bgColor-inset`, `borderColor-default`) and _component/pattern_ ("should only be used in component CSS", e.g. `button-primary-bgColor-hover`). A name is built from up to six parts, prefix, namespace, pattern, variant, property, scale, and only the property (e.g. `bgColor`, `borderColor`, which "usually matches a CSS property") is required ([Token names](https://primer.style/product/primitives/token-names/)). "Base color tokens don't respect color modes and should never be used directly in code or design"; functional tokens are preferred ([Color usage](https://primer.style/product/getting-started/foundations/color-usage/)).

**Colour roles.** accent ("links, selected, active, and focus states"), success, attention ("warning states, active processes such as queued PRs and tests in progress"), danger ("danger buttons and error states"), open, closed, done, sponsors. Foreground `fgColor-{role}` is for text and icons; backgrounds and borders come in `-muted` and `-emphasis` variants, and emphasis backgrounds "are always combined with `fgColor-onEmphasis`" ([Color usage](https://primer.style/product/getting-started/foundations/color-usage/)). Note: the role names describe _meaning_ (attention, danger, done), not hue.

**Size, radius, border.** `--control-{xsmall…xlarge}-size` = 1.5, 1.75, 2, 2.5, 3 rem; stack gap and padding `condensed | normal | spacious` = 0.5, 1, 1.5 rem; `--borderRadius-small/medium/large/full` = 0.1875, 0.375, 0.75 rem, full; `--borderWidth-thin/thick/thicker` = 1, 2, 4 px ([Size](https://primer.style/product/primitives/size/)). The Size page shows no touch-target token.

**Motion.** primer/primitives' guide names motion tokens `--motion-[property]-[semantic]`: duration `micro | short | medium | long` (100, 200, 300 ms, with 500 ms as the upper limit), easing `hover | enter | exit | move | linear`, transition `hover | stateChange | enter | exit` ([DESIGN_TOKENS_GUIDE.md](https://github.com/primer/primitives/blob/main/DESIGN_TOKENS_GUIDE.md)). The same guide names typography shorthands `--text-[role]-shorthand-[size]` with roles `display | title | body | subtitle | caption | codeBlock | codeInline`, and z-index layers paired with shadow levels.

**Patterns: notifications.** Choose the _state_ first (info, warning, critical, success, unavailable, upsell), then the component: Banner for page or section messages, InlineMessage for feedback on one action or field. "System update type messages cannot be dismissed until the issue is resolved." "Whenever possible, place messages near the action they are related to." In a Dialog, "prioritize showing messaging inside the Dialog after an action." Toasts have no guidance of their own; the page points to the accessibility toast guidance and suggests banners, inline messages or dialogs instead ([Notification messaging](https://primer.style/product/ui-patterns/notification-messaging/)).

**Content and voice.** "Clear but not cold", "Conversational but not jargon-y", "Inclusive but not disingenuous", "Helpful but not overly-prescriptive". "Use sentence case, and when in doubt, don't capitalize." Labels and buttons take no punctuation and start with an imperative verb. Errors: specific, no blame, apologise sparingly, no humour ([Content](https://primer.style/product/getting-started/foundations/content/)).

---

## 2. Material Design 3 (from Material Web; the guidelines site could not be read)

**Layers.** Material Web describes three token kinds: reference `--md-ref-*`, system `--md-sys-*` ("System tokens define decisions and roles that give the design system its character") and component tokens `--md-<component>-*`, which "are not prefixed with comp", e.g. `--md-filled-button-container-shape`. The system subsystems it names are color, typography, shape and motion; it notes it does not support motion tokens yet ([Material theming](https://material-web.dev/theming/material-theming/)).

**Colour roles.** "Tokens follow the naming convention `--md-sys-color-<token>`" and "All tokens have a corresponding `--md-sys-color-on-<token>` for content color with accessible contrast." Primary, secondary, tertiary and error each have a base role and a `-container` role; the neutral group has `background`, `surface` and its variants (`surface-container-lowest` … `-highest`, `surface-bright`, `surface-dim`), `outline` and `outline-variant` ([Color](https://material-web.dev/theming/color/)).

Patterns, interaction and content guidance could not be checked from the guidelines site.

---

## 3. Apple Human Interface Guidelines

**Layers.** Top-level topics: Getting started, Foundations, Patterns, Components, Inputs, Technologies ([HIG](https://developer.apple.com/design/human-interface-guidelines.md)).

- _Foundations_ include Accessibility, Color, Dark Mode, Icons, Layout, Materials, Motion, SF Symbols, Typography and **Writing** ([Foundations](https://developer.apple.com/design/human-interface-guidelines/foundations.md)). Voice is a foundation, beside colour and type.
- _Patterns_ include Drag and drop, Entering data, Feedback, Loading ("The best content-loading experience finishes before people become aware of it"), Modality, Settings, Undo and redo ([Patterns](https://developer.apple.com/design/human-interface-guidelines/patterns.md)).

**Semantic colour.** Dynamic system colours are "semantically defined by its purpose, rather than its appearance or color values", e.g. label, secondary label, separator, link, and system and grouped backgrounds with primary, secondary and tertiary levels. Rules: "Avoid using the same color to mean different things", "Avoid hard-coding system color values", "Avoid redefining the semantic meanings of dynamic system colors … don't use the separator color as a text color", and "Avoid relying solely on color to differentiate between objects, indicate interactivity, or communicate essential information" ([Color](https://developer.apple.com/design/human-interface-guidelines/color.md)).

**Touch targets.** iOS and iPadOS: default control size 44x44 pt, minimum 28x28 pt. "Offer alternatives to gestures … if you use a swipe gesture to dismiss a view, also make a button available." "Minimize use of time-boxed interface elements." Minimum text size on iOS 11 pt, default 17 pt ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility.md)).

**Motion.** "Add motion purposefully … Don't add motion for the sake of adding motion." "Make motion optional." "Aim for brevity and precision in feedback animations." "In apps, generally avoid adding motion to UI interactions that occur frequently." "Let people cancel motion." ([Motion](https://developer.apple.com/design/human-interface-guidelines/motion.md)). Apple publishes no duration tokens for apps.

**Writing.** "Create a list of common terms, and reference that list to keep your language consistent." "Be action oriented … When labeling buttons and links, it's almost always best to use a verb." "Choose a style for each UI element type and use it consistently." "Avoid using _we_." Errors: "display it as close to the problem as possible, avoid blame, and be clear about what someone can do to fix it." "Provide clear next steps on any blank screens." "Choose the right delivery method" by urgency ([Writing](https://developer.apple.com/design/human-interface-guidelines/writing.md)).

---

## 4. Microsoft Fluent 2

**Layers.** Design-language pages (each its own URL): Color, Typography, Shapes, Elevation, Motion, Material, Accessibility, Content design, plus Design tokens; then Components per platform ([Design tokens](https://fluent2.microsoft.design/design-tokens), [Shapes](https://fluent2.microsoft.design/shapes), [Motion](https://fluent2.microsoft.design/motion), [Content design](https://fluent2.microsoft.design/content-design)). No separate patterns section was found in the navigation.

**Token tiers.** Global tokens are "context-agnostic and store raw values, like hex codes for color" and also typography, border radius, stroke width and animation; alias tokens "add semantic meaning to the stored values" ([Design tokens](https://fluent2.microsoft.design/design-tokens)).

**Colour names.** `color` + group (Neutral, Brand, Status, Palette) + part (Background, Foreground, Stroke, Shadow) + variant (`1`, `2`, `Inverted` …), with per-state values (Rest, Hover, Pressed, Selected, Disabled): `colorNeutralForeground1`, `colorBrandBackground`, `colorStatusDangerForeground1`, `colorStatusWarningBorder1`, `colorPaletteRedBackground1` ([Web alias color tokens](https://fluent2.microsoft.design/color-tokens)). Status colours are a group of their own, apart from brand and neutral.

**Shapes.** Corner radius None 0, Small 2, Medium 4 (buttons, dropdowns), Large 8, X-Large 12 (sheets, popovers), Circle 50%; stroke Thin 1, Thick 2, Thicker 3, Thickest 4 px on web ([Shapes](https://fluent2.microsoft.design/shapes)).

**Motion.** Principles: Functional ("applied with purpose and intent"), Natural, Consistent, Appealing; the page gives no token names ([Motion](https://fluent2.microsoft.design/motion)).

**Content.** "Keep it simple", "Get to the point fast", "Talk like a person"; sentence case on web; avoid periods in headers, buttons, labels ([Content design](https://fluent2.microsoft.design/content-design)).

---

## 5. IBM Carbon

**Layers.** Getting started; Building blocks (Foundations, Components, Patterns); Building experiences. Foundations: 2x Grid, Color, Typography, Spacing, Motion, Icons, Themes, Content. Patterns include Notifications, Loading, Empty states, Status indicators, Dialogs, Forms, Disabled states, Read-only states ([carbondesignsystem.com](https://carbondesignsystem.com)).

**Colour names.** "The first part of the token name references the general UI element the color is being applied to" and "the second part … its unique role within the element group"; states are suffixes (`$background-hover`). Examples `$background`, `$layer`, `$border-subtle`, `$text-primary`, `$support-error`; the Support group is for "notification elements and status indicators". "Color token names and roles are the same across themes, only the assigned value will change" across White, Gray 10, Gray 90, Gray 100 ([Color](https://carbondesignsystem.com/elements/color/overview/)).

**Spacing.** `$spacing-01` … `$spacing-13` = 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160 px ([Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing)).

**Motion.** Durations `fast-01` 70 ms (button, toggle), `fast-02` 110, `moderate-01` 150, `moderate-02` 240 (toast, expansion), `slow-01` 400, `slow-02` 700 (background dimming). Easing Standard, Entrance, Exit, each in a _productive_ style ("efficiency and responsiveness, while remaining subtle and out of the way") and an _expressive_ one for significant moments ([Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion)).

**Notifications.** Each notification is a _status_ (informational, success, warning, error; each a colour plus an icon) and a _type_ by disruption: inline, toast, actionable, callout, banner, notification panel, modal. Inline "stays until the user dismisses it or the issue is resolved"; banner "only one should show at a time"; "Don't use notifications that dismiss on a timer for critical or emergency messages" ([Notifications](https://www.carbondesignsystem.com/building-blocks/core/patterns/notifications)).

**Content.** "Use sentence-style capitalization for headings, titles, labels, banners, and similar elements"; terms and voice come from IBM Style ([Content](https://www.carbondesignsystem.com/building-blocks/foundations/content)).

---

## 6. shadcn/ui theming

**Scope.** Colour tokens and one radius only; the theming page defines no spacing, type scale, motion or patterns. Tokens: `background`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `sidebar` with `-foreground` pairs; `destructive`, `border`, `input`, `ring`; `chart-1` … `chart-5`; sidebar extras; `radius`. "The base token controls the surface color and the `-foreground` token controls the text and icon color." A new colour such as `--warning` / `--warning-foreground` is defined under `:root` and `.dark` and exposed with `@theme inline`. "Changing `--radius` updates the entire radius scale." ([Theming](https://ui.shadcn.com/docs/theming)). Spacing, type and motion fall back to Tailwind's own scales.

---

## Synthesis

### The common layer structure

Every system read separates the same five layers, though they name them differently:

| Layer             | Primer                   | Material (Web)   | Apple HIG                                   | Fluent 2        | Carbon                         | shadcn                   |
| ----------------- | ------------------------ | ---------------- | ------------------------------------------- | --------------- | ------------------------------ | ------------------------ |
| Raw values        | base tokens              | `md-ref`         | system colour values (not to be hard-coded) | global tokens   | colour palette, spacing scale  | Tailwind scales          |
| Semantic roles    | functional tokens        | `md-sys`         | dynamic system colours                      | alias tokens    | theme tokens (`$text-primary`) | `--primary`, `--muted` … |
| Component tokens  | component/pattern tokens | `md-<component>` | (in components)                             | (per component) | component tokens               | component classes        |
| Patterns          | UI patterns              | (not read)       | Patterns                                    | (not found)     | Patterns                       | none                     |
| Content and voice | Content foundation       | (not read)       | Writing foundation                          | Content design  | Content foundation             | none                     |

Shared conventions:

1. **Semantic names describe the job, not the hue.** Primer `attention`, Fluent `StatusDanger`, Carbon `support-error`, Apple `secondaryLabel`. Apple says it outright: don't redefine a semantic colour's meaning and don't use the same colour for two meanings.
2. **Surface and content come in pairs.** Material `X` / `on-X`, shadcn `X` / `X-foreground`, Primer `bgColor-*-emphasis` with `fgColor-onEmphasis`, Fluent Background / Foreground / Stroke.
3. **A name is assembled from parts**: element or property, role, variant (muted, emphasis, 1, 2), state (rest, hover, pressed). Primer, Fluent and Carbon all spell this order out.
4. **Status is its own small family** (info, success, warning or attention, danger or error), apart from brand or accent, and every system pairs a status colour with an icon or words.
5. **Notifications are a pattern, not a component**: pick the status, then the vehicle by disruption (inline, banner, dialog), with rules on placement next to the cause, one banner at a time, no timed dismissal for anything important. Primer and Carbon both steer away from toasts.
6. **Motion is a short token set**: 3 to 6 durations by purpose (micro, enter, exit, dimming) and separate enter and exit easings; Apple and Fluent add principles (purposeful, brief, optional).
7. **Voice is a foundation**, with a term list, sentence case, verb-first labels, errors next to the cause that say what to do.

### What matters for a single-user, phone-first tool

Matters a lot:

- **Semantic colour roles, few of them**, each with one meaning: neutral surfaces and text, accent (focus, links, selection), and a status family (live or success, attention, danger), plus k-factory's own categorical Flow colours. Primer's roles fit, since k-factory already takes Primer's values.
- **Surface/content pairs and contrast rules**, because the Appearance switches light and dark (ADR 0024).
- **A touch-target size as a named value** (Apple: 44 pt default, 28 pt minimum), because the principles already set 44 px and 24 px; Primer's control sizes stop at 3 rem.
- **The notification pattern as a table of states × vehicles**, because principles 1, 2, 6 and 9 already describe it; Primer's and Carbon's versions show the vocabulary (state, vehicle, placement, dismissal).
- **Motion tokens by purpose** (enter, exit, state change), which k-factory already has from Primer.
- **Voice and a term list** (Apple: "create a list of common terms"), which GLOSSARY.md already is for nouns; the systems add verbs, capitalisation and error wording.
- **Interaction patterns for gestures with a visible tap** (Apple drag and drop, gesture alternatives).

Matters less:

- Brand layers, multi-theme families (Carbon's four themes), density modes, elevation scales and z-index ladders beyond overlay and modal, component tokens for a large library, and cross-platform naming. One Owner on one web app needs roles and patterns more than a token pipeline.

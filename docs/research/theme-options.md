# Theme and motion options for a terminal-first phone app

Research for [#77](https://github.com/k-electron/k-factory/issues/77), feeding the visual and
motion pass in #57. Gathered 2026-12-10 from primary sources (linked inline and listed at the
end). Hex values come from each scheme's own published palette or terminal port. The oklch
values were converted from those hex values with the standard OKLab matrices, and the converter
was checked against known pairs (`#0a0a0a` gives `oklch(0.145 0 0)`, shadcn/ui's own dark
background). Contrast ratios use the WCAG 2 relative-luminance formula.

## Short answer

Four candidates are worth showing side by side on the demo page. Each scheme has a light and a
dark variant, an MIT licence and a published terminal palette.

|                                     | Character                                                              | UI font / mono font                         | Motion                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| **A. Primer** (GitHub Light / Dark) | Crisp, neutral, familiar from GitHub, where the Pipeline's issues live | Mona Sans / Monaspace Neon                  | Primer's own motion tokens: 100 / 200 / 300 ms, enter eases out, exit eases in     |
| **B. Catppuccin** (Latte / Mocha)   | Friendly pastel, the most widely ported dev scheme, mauve accent       | Inter / JetBrains Mono (full upstream file) | Material 3 "emphasized" curves, 250 to 400 ms for Sheets, a little more expressive |
| **C. Rosé Pine** (Dawn / Main)      | Calm, muted, low glare, soft purples                                   | Geist / Geist Mono                          | Fades first, short (150 to 250 ms), almost no transforms                           |
| **D. Flexoki** (Light / Dark)       | Inky paper, warm, editorial, made for reading and writing              | IBM Plex Sans / IBM Plex Mono               | Print-like stillness: crossfades only, 100 to 200 ms                               |

Whichever is picked, four things fix most of the "last century" feel regardless of palette:

1. **Give xterm.js a full 16-colour ANSI palette.** Today it gets only a background and a
   foreground, so every ANSI colour Claude Code prints comes from xterm.js's built-in defaults
   (below).
2. **Load a mono font that has box-drawing glyphs.** The Fontsource JetBrains Mono package the
   app bundles leaves out U+2500 to U+259F, so the TUI's borders and blocks fall back to another
   font.
3. **Ship light and dark, following the system setting.** Today the app is dark only.
4. **Put motion on tokens and honour `prefers-reduced-motion`.** Nothing in `web/src` does that
   today.

## Where the app is today

Read from `origin/main` at 70d5566.

- **Tokens.** `web/src/index.css` holds the shadcn/ui variables, dark only (`color-scheme: dark`,
  `<html class="dark">`). The greys are untinted (`oklch(0.2 0 0)` background) and blue
  (`oklch(0.62 0.19 258)`) is the one accent. The `chart-*` tokens are absent and one custom
  token, `--status-live`, is added. `components.json` is style `new-york`, base colour `neutral`.
- **Terminal theme.** `web/src/terminalConnection.ts` builds the `Terminal` with
  `theme: { background, foreground }` read from `--background` and `--foreground`. That works
  for oklch because xterm.js validates a colour by assigning it to a canvas `fillStyle` and
  reading the pixel back (`src/common/Color.ts`, `css.toColor`), so any CSS colour a canvas
  accepts is fine. Every other `ITheme` slot keeps xterm.js's defaults
  (`src/browser/Types.ts` and `src/browser/services/ThemeService.ts`, xterm 6.0.0):
  - ANSI 0 to 7: `#2e3436 #cc0000 #4e9a06 #c4a000 #3465a4 #75507b #06989a #d3d7cf`
  - ANSI 8 to 15: `#555753 #ef2929 #8ae234 #fce94f #729fcf #ad7fa8 #34e2e2 #eeeeec`
  - cursor `#ffffff`

  That fixed palette was chosen with no reference to the app's tokens, and it is the most visible
  "old terminal" cue.
- **Terminal font.** `@fontsource/jetbrains-mono/400.css` (static, one weight, OFL-1.1) is
  imported in `main.tsx`, and the terminal uses `"JetBrains Mono", ui-monospace, Menlo,
  monospace` at 13 px with `cursorBlink: true`. Bold text has no real bold face, so the browser
  synthesises it.
- **Glyph coverage (checked by reading each font's `cmap` table).**
  - The six Fontsource subsets of JetBrains Mono 400 (cyrillic-ext, cyrillic, greek, vietnamese,
    latin-ext, latin) contain **no** box-drawing (`─ ╭`), block (`█`) or geometric (`●`)
    glyphs, and no `❯` or `✓`.
  - The upstream `JetBrainsMono-Regular.ttf` from the JetBrains repo has all of them.
  - With the DOM renderer (the app loads no WebGL addon), xterm.js draws every character from
    the font. Its `customGlyphs` box-drawing option "doesn't work with the DOM renderer"
    (`typings/xterm.d.ts`).
  - So the TUI's borders and blocks are drawn from the fallback font: `ui-monospace` exists only
    in Safari, so that is SF Mono on iOS and the generic `monospace` on Android.
- **UI font.** No UI font is set, so it is the browser default sans-serif.
- **Motion.**
  - shadcn components animate through `tw-animate-css` 1.4.0 (MIT). Its `animate-in` and
    `animate-out` default to **150 ms `ease`**, and accordion and collapsible animations to
    200 ms `ease-out` (read from `dist/tw-animate.css`).
  - `sheet.tsx` uses `transition ease-in-out`, closing in 300 ms and opening in 500 ms.
  - Two hand-written transitions exist, both without explicit durations: `Pipeline.tsx`
    (chevron rotate) and `ButtonCard.tsx` (colour and shadow).
  - No `motion-reduce:`, `motion-safe:` or `prefers-reduced-motion` appears anywhere in
    `web/src`, and `tw-animate-css` has no reduced-motion handling of its own.
- **Browser chrome.** `<meta name="theme-color" content="#1a1a1a">`, a single dark value.

## Constraints from the primary sources

### shadcn/ui and Tailwind 4

- **shadcn/ui token set.** The [theming docs](https://ui.shadcn.com/docs/theming) list:
  - `background`, `foreground`
  - `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, each with a `-foreground`
  - `destructive`, `border`, `input`, `ring`
  - `chart-1` to `chart-5`
  - eight `sidebar-*` tokens
  - `radius`, under `:root` only

  Light values go in `:root` and dark values in `.dark`. A new token is added under both and
  exposed with `@theme inline { --color-<name>: var(--<name>); }`, the way `--status-live`
  already is.
- **shadcn/ui base colours.** The current base colours are Neutral, Stone, Zinc, Mauve, Olive,
  Mist and Taupe.
- **shadcn/ui styles.** Separately, `npx shadcn create`
  ([changelog, Dec 2025](https://ui.shadcn.com/docs/changelog/2025-12-shadcn-create)) offers
  visual _styles_ that "rewrite the component code", not just tokens:
  - Vega: "The classic shadcn/ui look."
  - Nova: "Reduced padding and margins for compact layouts."
  - Maia: "Soft and rounded, with generous spacing."
  - Lyra: "Boxy and sharp. Pairs well with mono fonts."
  - Mira: "Compact. Made for dense interfaces."

  Three more have followed:
  - [Luma](https://ui.shadcn.com/docs/changelog/2026-03-luma): "Rounded geometry. Soft
    elevation. Breathable layouts."
  - [Sera](https://ui.shadcn.com/docs/changelog/2026-04-sera): "typography-first … square
    corners", serif headings.
  - [Rhea](https://ui.shadcn.com/docs/changelog/2026-05-rhea): "A more compact Luma … Built
    for focused product interfaces."

  The palette candidates below are independent of style. Lyra (mono-friendly, boxy) or Rhea
  (dense, rounded) are the natural pairings for a terminal-first phone UI, and are worth
  previewing with the chosen palette.
- **Tailwind 4 theme namespaces** ([docs](https://tailwindcss.com/docs/theme)). `--font-*`,
  `--ease-*` and `--animate-*` (with `@keyframes` inside `@theme`) create utilities.
  `@theme inline` writes the value into the utility rather than referencing the variable. The
  default eases are:
  - `--ease-in: cubic-bezier(0.4, 0, 1, 1)`
  - `--ease-out: cubic-bezier(0, 0, 0.2, 1)`
  - `--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1)`
- **Tailwind 4 variants** ([docs](https://tailwindcss.com/docs/hover-focus-and-other-states)).
  `motion-safe:` and `motion-reduce:` map to `prefers-reduced-motion`.

### xterm.js

- **`ITheme`** ([API](https://xtermjs.org/docs/api/terminal/interfaces/itheme/)) has 28
  optional slots:
  - `background`, `foreground`, `cursor`, `cursorAccent`
  - `selectionBackground`, `selectionForeground`, `selectionInactiveBackground`
  - the 16 ANSI names (`black` … `brightWhite`)
  - `extendedAnsi` (indexes 16 to 255)
  - three scrollbar-slider colours and `overviewRulerBorder`
- **Options that matter here** (`typings/xterm.d.ts`, 6.0.0):
  - `minimumContrastRatio`: "4.5: Minimum for WCAG AA" (default 1, off) changes foreground
    colours on the fly to meet the ratio.
  - `cursorStyle` (block, underline or bar) and `cursorInactiveStyle`.
  - `cursorBlink`.
  - `fontWeight` and `fontWeightBold`.
- **Changing options at run time.** The app already changes `terminal.options.fontFamily` at
  run time, so a light/dark switch can set `terminal.options.theme` the same way.

### Claude Code and tmux

- **Claude Code themes.** Claude Code picks its own colours from its theme, not from the
  terminal ([terminal config](https://code.claude.com/docs/en/terminal-config#match-the-color-theme)).
  "Selecting the auto option detects your terminal's light or dark background". The built-in
  presets are `dark`, `light`, `dark-daltonized`, `light-daltonized`, `dark-ansi` and
  `light-ansi`. Custom themes live in `~/.claude/themes/*.json` and override tokens such as
  `claude`, `text`, `promptBorder`, `diffAdded` and `userMessageBackground`.
- **What this means for a light theme.** A light app theme needs Claude Code on `light` or
  `auto`, or its truecolour text will clash. The `-ansi` presets draw with the 16 ANSI colours,
  so they would take the palette from the xterm.js theme itself.
- **How "auto" reaches xterm.js.**
  - xterm.js answers OSC 11 background queries (`InputHandler.ts`, `setOrReportBgColor`).
  - tmux 3.4 and later "query the client terminal for foreground and background colours and if
    OSC 10 or 11 is received … return the colour from the first attached client"
    ([tmux CHANGES](https://github.com/tmux/tmux/blob/master/CHANGES)).
  - tmux 3.6 adds mode 2031 light/dark reporting.
  - xterm.js 6.0.0 has no mode 2031 handler.

  So Claude Code's "auto" can probably see the xterm.js theme through tmux, but a light/dark
  switch while a Session runs is unlikely to reach it. This is not verified; it needs a
  prototype.

### Fonts on iOS and Android, bundled with no CDN

- **System fonts differ by platform.** `ui-monospace` is supported only in Safari (13.1, iOS
  13.4), never in Chrome or Android WebView, while `system-ui` works everywhere
  ([MDN browser-compat-data](https://github.com/mdn/browser-compat-data) 8.1.12). A system-font
  stack therefore gives SF on iPhone and whatever the vendor ships on Android, and the
  terminal's cell metrics differ between them.
- **That is why the fonts below are bundled.** The AOSP font configuration could not be
  fetched to name Android's defaults: the host was refused, so this is noted as tried.
- **[Fontsource](https://fontsource.org/docs/getting-started/install) packages** "let you
  bundle and self-host fonts with your web application", through a bundler such as Vite.
  Variable packages are `@fontsource-variable/<name>`, with family names such as
  `'Inter Variable'`.
- **Vite** hashes and bundles any file referenced from a CSS `url()`, and serves `web/public/`
  as-is at `/` ([Vite assets](https://vite.dev/guide/assets)). So upstream `.woff2` files can
  also be self-hosted, with their `OFL.txt` beside them.
- **Nothing reaches a CDN at run time either way.** That fits ADR-0002 and PRINCIPLES 2 and 10.

**Every font below is SIL OFL-1.1.** Sizes are each package's latin `woff2` file, taken from
the npm tarballs.

| Font                        | Package or source                                                                                                                                | Latin woff2                        | Box drawing `─ ╭ █`                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- | ----------------------------------------------------------------------------- |
| Inter Variable              | `@fontsource-variable/inter` 5.3.1                                                                                                               | 48 KB                              | n/a (UI)                                                                      |
| Geist Variable              | `@fontsource-variable/geist` 5.3.1                                                                                                               | 29 KB                              | n/a (UI)                                                                      |
| Mona Sans Variable          | `@fontsource-variable/mona-sans` 5.3.1                                                                                                           | 40 KB                              | n/a (UI). Reserved Font Name "Mona": don't subset or modify and keep the name |
| IBM Plex Sans Variable      | `@fontsource-variable/ibm-plex-sans` 5.3.1                                                                                                       | 46 KB                              | n/a (UI)                                                                      |
| Geist Mono Variable         | `@fontsource-variable/geist-mono` 5.3.1                                                                                                          | 23 KB + 6 KB `symbols2`            | **yes**: the `symbols2` subset covers U+2500 to U+259F                        |
| IBM Plex Mono               | `@fontsource/ibm-plex-mono` 5.3.2 (static weights)                                                                                               | 15 KB + 5 KB `symbols2` per weight | **yes** (`symbols2`)                                                          |
| JetBrains Mono (Fontsource) | `@fontsource/jetbrains-mono`, already a dependency                                                                                               | 40 KB (variable)                   | **no**: no subset carries them                                                |
| JetBrains Mono (upstream)   | `fonts/webfonts/JetBrainsMono-Regular.woff2` in [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono), self-hosted               | 92 KB per weight                   | **yes**, plus `● ❯ ✓`                                                         |
| Monaspace Neon (Fontsource) | `@fontsource/monaspace-neon` 5.3.1, one latin file                                                                                               | 44 KB                              | **no**                                                                        |
| Monaspace Neon (upstream)   | `fonts/Web Fonts/Static Web Fonts/…/MonaspaceNeon-Regular.woff2` in [githubnext/monaspace](https://github.com/githubnext/monaspace), self-hosted | 200 KB per weight                  | **yes**, plus `⏺ ● ❯ ✓`                                                       |

None of these fonts has `✻` (U+273B) or `⎿` (U+23BF), which Claude Code also prints. Those will
always fall back to a system font, whatever is picked. On iOS that is fine; on Android check the
cell width in the prototype.

### Motion guidance for phone web

- **[MDN `prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion).**
  Widely available since January 2020. Set on iOS in "Settings > Accessibility > Motion" and on
  Android 9+ in "Settings > Accessibility > Remove animations". Motion should be "remove[d],
  reduce[d], or replace[d]", and MDN's example swaps a scale animation for an opacity "dissolve",
  because "scaling or panning large objects can be vestibular motion triggers".
- **[WCAG 2.2 SC 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)**
  (AAA): "Motion animation triggered by interaction can be disabled". Motion animation "does not
  include changes of color, blurring, or opacity". So under reduced motion, opacity fades can
  stay while slides and scales go.
- **[Apple HIG, Motion](https://developer.apple.com/design/human-interface-guidelines/motion)**:
  - "Add motion purposefully … Don't add motion for the sake of adding motion."
  - "Make motion optional."
  - "Aim for brevity and precision in feedback animations."
  - "In apps, generally avoid adding motion to UI interactions that occur frequently."
  - "Let people cancel motion … don't make people wait for an animation to complete."
- **Material 3 motion tokens** ([material-web `md-sys-motion`, v0.192](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-motion.scss), Apache-2.0):
  - durations: short 50 / 100 / 150 / 200 ms, medium 250 / 300 / 350 / 400 ms, long
    450 to 600 ms
  - `emphasized` `cubic-bezier(0.2, 0, 0, 1)`
  - `emphasized-decelerate` `cubic-bezier(0.05, 0.7, 0.1, 1)`
  - `emphasized-accelerate` `cubic-bezier(0.3, 0, 0.8, 0.15)`
  - `standard` `cubic-bezier(0.2, 0, 0, 1)`
  - `standard-decelerate` `cubic-bezier(0, 0, 0, 1)`
  - `standard-accelerate` `cubic-bezier(0.3, 0, 1, 1)`
- **Primer motion tokens** (`@primer/primitives` 11.10.1, `dist/css/functional/motion/motion.css`, MIT):
  - micro 100 ms for "hover, focus ring, and color shifts"
  - short 200 ms for "expand/collapse, toggles"
  - medium 300 ms for "elements entering or exiting the viewport, such as modals and dropdowns"
  - long 500 ms "use sparingly"
  - enter easing `cubic-bezier(0.3, 0.8, 0.6, 1)`, exit `cubic-bezier(0.7, 0.1, 0.75, 0.9)`,
    move `cubic-bezier(0.6, 0, 0.2, 1)`
  - exits use the short duration (200 ms) and enters the medium one (300 ms)
- **Platform features in the phone browsers** (MDN browser-compat-data 8.1.12):
  - Same-document View Transitions (`document.startViewTransition`): iOS Safari 18, Chrome
    Android 111, Firefox 144. This is the path for "an Idea sliding between Stages" without a
    new dependency.
  - `@starting-style`: iOS 17.5, Chrome 117.
  - `oklch()`: iOS 15.4, Chrome 111.

## Candidate A: Primer (GitHub Light / GitHub Dark)

**Character.** Neutral and crisp, with blue-grey tints. Nobody will call it dated, and it reads
as "the same place as my issues". Lowest risk; the least personality of the four.

**Source and licence.** `@primer/primitives` 11.10.1 functional themes `light.css` and `dark.css`
(MIT, © GitHub). The terminal colours are Primer's own `--ansi-*` tokens in the same files.
Primer also ships colourblind, tritanopia and high-contrast variants of both, for later.

**Tokens.** All `*-foreground` tokens not listed equal `--foreground`. The `sidebar-*` tokens
follow `sidebar`, `primary` and `border`.

```css
:root {
  --background: oklch(1 0 0); /* #ffffff bgColor-default */
  --foreground: oklch(0.254 0.011 254); /* #1f2328 fgColor-default */
  --card: oklch(1 0 0); /* #ffffff */
  --popover: oklch(1 0 0); /* #ffffff overlay-bgColor */
  --primary: oklch(0.54 0.191 257.5); /* #0969da bgColor-accent-emphasis */
  --primary-foreground: oklch(1 0 0); /* #ffffff fgColor-onEmphasis */
  --secondary: oklch(0.978 0.003 247.9); /* #f6f8fa control-bgColor-rest */
  --muted: oklch(0.978 0.003 247.9); /* #f6f8fa bgColor-muted */
  --muted-foreground: oklch(0.495 0.022 250.8); /* #59636e fgColor-muted */
  --accent: oklch(0.96 0.005 247.9); /* #eff2f5 control-bgColor-hover */
  --destructive: oklch(0.552 0.205 24.5); /* #cf222e bgColor-danger-emphasis */
  --border: oklch(0.881 0.013 244.3); /* #d1d9e0 borderColor-default */
  --input: oklch(0.881 0.013 244.3); /* #d1d9e0 */
  --ring: oklch(0.54 0.191 257.5); /* #0969da focus outline */
  --sidebar: oklch(0.978 0.003 247.9); /* #f6f8fa */
  --status-live: oklch(0.524 0.14 148); /* #1a7f37 fgColor-success */
}
.dark {
  --background: oklch(0.176 0.014 258.4); /* #0d1117 */
  --foreground: oklch(0.97 0.01 247.9); /* #f0f6fc */
  --card: oklch(0.22 0.018 255.7); /* #151b23 bgColor-muted */
  --popover: oklch(0.22 0.018 255.7); /* #151b23 */
  --primary: oklch(0.569 0.202 259.7); /* #1f6feb */
  --primary-foreground: oklch(1 0 0); /* #ffffff */
  --secondary: oklch(0.274 0.018 251.9); /* #212830 control-bgColor-rest */
  --muted: oklch(0.22 0.018 255.7); /* #151b23 */
  --muted-foreground: oklch(0.677 0.016 254.6); /* #9198a1 */
  --accent: oklch(0.292 0.02 260.6); /* #262c36 control-bgColor-hover */
  --destructive: oklch(0.586 0.201 26.8); /* #da3633 */
  --border: oklch(0.384 0.018 254.7); /* #3d444d */
  --input: oklch(0.384 0.018 254.7); /* #3d444d */
  --ring: oklch(0.569 0.202 259.7); /* #1f6feb */
  --sidebar: oklch(0.104 0.019 248.3); /* #010409 bgColor-inset */
  --status-live: oklch(0.695 0.181 145.6); /* #3fb950 */
}
```

Primer's own primary _button_ is green (`button-primary-bgColor-rest` → `bgColor-success-emphasis`).
Blue is used here to keep the app's one-accent rule.

**Contrast.**

|                                | Light | Dark |
| ------------------------------ | ----- | ---- |
| foreground on background       | 15.8  | 17.4 |
| muted-foreground on background | 6.1   | 6.5  |
| primary-foreground on primary  | 5.2   | 4.6  |
| destructive on background      | 5.4   | 4.1  |

Dark destructive at 4.1 is fine for a button fill but below 4.5 as small text.

**xterm.js theme.**

```ts
const primerLight: ITheme = {
  background: "#ffffff",
  foreground: "#1f2328",
  cursor: "#0969da",
  cursorAccent: "#ffffff",
  selectionBackground: "#0969da33",
  black: "#1f2328",
  red: "#cf222e",
  green: "#116329",
  yellow: "#4d2d00",
  blue: "#0969da",
  magenta: "#8250df",
  cyan: "#1b7c83",
  white: "#59636e",
  brightBlack: "#393f46",
  brightRed: "#a40e26",
  brightGreen: "#1a7f37",
  brightYellow: "#633c01",
  brightBlue: "#218bff",
  brightMagenta: "#a475f9",
  brightCyan: "#3192aa",
  brightWhite: "#818b98",
};
const primerDark: ITheme = {
  background: "#0d1117",
  foreground: "#f0f6fc",
  cursor: "#4493f8",
  cursorAccent: "#0d1117",
  selectionBackground: "#1f6febb3",
  black: "#2f3742",
  red: "#ff7b72",
  green: "#3fb950",
  yellow: "#d29922",
  blue: "#58a6ff",
  magenta: "#be8fff",
  cyan: "#39c5cf",
  white: "#f0f6fc",
  brightBlack: "#656c76",
  brightRed: "#ffa198",
  brightGreen: "#56d364",
  brightYellow: "#e3b341",
  brightBlue: "#79c0ff",
  brightMagenta: "#d2a8ff",
  brightCyan: "#56d4dd",
  brightWhite: "#ffffff",
};
```

`cursor` uses `fgColor-accent` and the selection uses `selection-bgColor`. In the light palette,
`white` is a mid grey, so `white` text stays legible on the white background.

**Fonts.**

- **UI: Mona Sans Variable** (`@fontsource-variable/mona-sans`, GitHub's typeface).
- **Mono: Monaspace Neon** (GitHub Next). Self-host the upstream `MonaspaceNeon-Regular.woff2`
  and `-Bold.woff2` in `web/public/fonts/` with the OFL text, because Fontsource's Monaspace file
  lacks box drawing. About 200 KB per weight. Monaspace's licence reserves the font names
  "Monaspace" and "Neon", so a subset copy would have to be renamed; ship the files unmodified.
- **Fallback mono:** Geist Mono from Fontsource.

**Motion.** Use Primer's tokens as written above:

- hover and press: 100 ms
- collapsibles and Stage expand: 200 ms, move easing
- Sheets and Dialogs: open 300 ms with ease-out (`0.3, 0.8, 0.6, 1`), close 200 ms with ease-in
- 500 ms only for a Move between Stages

The effect is functional and quick, never bouncy.

## Candidate B: Catppuccin (Latte / Mocha)

**Character.** Soft pastel colours on a blue-violet base, with a mauve accent. It is the scheme
with the most ports, so the owner may already use it in other tools. Warmer and more playful
than Primer. Light mode is lower in contrast than Primer or Flexoki.

**Source and licence.** [catppuccin/palette](https://github.com/catppuccin/palette)
`palette.json`, which also defines `ansiColors` per flavour (MIT, © Catppuccin). Role mapping
follows the official [style guide](https://github.com/catppuccin/catppuccin/blob/main/docs/style-guide.md):

- background pane: Base
- secondary panes: Mantle and Crust
- surface elements: Surface 0 to 2
- sub-labels: Subtext 0 and 1
- links and tags: Blue
- selection: Overlay 2 at 20 to 30%
- cursor: Rosewater
- on-accent text: Base

Here the app chrome sits on Mantle and the cards and terminal on Base, so in both flavours a card
is lighter than the page.

**Tokens.**

```css
:root {
  /* Latte */
  --background: oklch(0.933 0.009 264.5); /* #e6e9ef mantle */
  --foreground: oklch(0.435 0.043 279.3); /* #4c4f69 text */
  --card: oklch(0.958 0.006 264.5); /* #eff1f5 base */
  --popover: oklch(0.958 0.006 264.5); /* #eff1f5 */
  --primary: oklch(0.555 0.25 297); /* #8839ef mauve */
  --primary-foreground: oklch(0.958 0.006 264.5); /* #eff1f5 base */
  --secondary: oklch(0.857 0.014 268.5); /* #ccd0da surface0 */
  --muted: oklch(0.906 0.012 264.5); /* #dce0e8 crust */
  --muted-foreground: oklch(0.492 0.038 279.3); /* #5c5f77 subtext1 */
  --accent: oklch(0.857 0.014 268.5); /* #ccd0da surface0 */
  --destructive: oklch(0.55 0.216 19.8); /* #d20f39 red */
  --border: oklch(0.857 0.014 268.5); /* #ccd0da surface0 */
  --input: oklch(0.808 0.017 271.2); /* #bcc0cc surface1 */
  --ring: oklch(0.664 0.175 273.1); /* #7287fd lavender */
  --sidebar: oklch(0.906 0.012 264.5); /* #dce0e8 crust */
  --status-live: oklch(0.625 0.177 140.4); /* #40a02b green */
}
.dark {
  /* Mocha */
  --background: oklch(0.216 0.025 284.1); /* #181825 mantle */
  --foreground: oklch(0.879 0.043 272.3); /* #cdd6f4 text */
  --card: oklch(0.243 0.03 283.9); /* #1e1e2e base */
  --popover: oklch(0.243 0.03 283.9); /* #1e1e2e */
  --primary: oklch(0.787 0.119 304.8); /* #cba6f7 mauve */
  --primary-foreground: oklch(0.183 0.02 284.2); /* #11111b crust */
  --secondary: oklch(0.324 0.032 282); /* #313244 surface0 */
  --muted: oklch(0.324 0.032 282); /* #313244 */
  --muted-foreground: oklch(0.751 0.04 273.9); /* #a6adc8 subtext0 */
  --accent: oklch(0.324 0.032 282); /* #313244 */
  --destructive: oklch(0.756 0.13 2.8); /* #f38ba8 red */
  --border: oklch(0.324 0.032 282); /* #313244 */
  --input: oklch(0.404 0.032 280.2); /* #45475a surface1 */
  --ring: oklch(0.817 0.091 277.3); /* #b4befe lavender */
  --sidebar: oklch(0.183 0.02 284.2); /* #11111b crust */
  --status-live: oklch(0.858 0.109 142.7); /* #a6e3a1 green */
}
```

**Contrast.**

|                                     | Latte | Mocha |
| ----------------------------------- | ----- | ----- |
| foreground on background            | 6.6   | 12.1  |
| muted-foreground on background      | 5.1   | 7.9   |
| primary-foreground on primary       | 4.8   | 9.2   |
| `--status-live` green on background | 2.7   | 11.8  |

The Latte green dot at 2.7 is below the 3:1 that WCAG 1.4.11 asks of non-text UI. Give it a ring
or a label in light mode. Subtext 0 (`#6c6f85`) as muted text in Latte would only reach 4.1,
which is why Subtext 1 is used.

**xterm.js theme.** The ANSI values are the `ansiColors` from `palette.json`. The terminal sits
on Base, which is `--card`.

```ts
const latte: ITheme = {
  background: "#eff1f5",
  foreground: "#4c4f69",
  cursor: "#dc8a78",
  cursorAccent: "#eff1f5",
  selectionBackground: "#7c7f9340",
  black: "#5c5f77",
  red: "#d20f39",
  green: "#40a02b",
  yellow: "#df8e1d",
  blue: "#1e66f5",
  magenta: "#ea76cb",
  cyan: "#179299",
  white: "#acb0be",
  brightBlack: "#6c6f85",
  brightRed: "#de293e",
  brightGreen: "#49af3d",
  brightYellow: "#eea02d",
  brightBlue: "#456eff",
  brightMagenta: "#fe85d8",
  brightCyan: "#2d9fa8",
  brightWhite: "#bcc0cc",
};
const mocha: ITheme = {
  background: "#1e1e2e",
  foreground: "#cdd6f4",
  cursor: "#f5e0dc",
  cursorAccent: "#11111b",
  selectionBackground: "#9399b240",
  black: "#45475a",
  red: "#f38ba8",
  green: "#a6e3a1",
  yellow: "#f9e2af",
  blue: "#89b4fa",
  magenta: "#f5c2e7",
  cyan: "#94e2d5",
  white: "#a6adc8",
  brightBlack: "#585b70",
  brightRed: "#f37799",
  brightGreen: "#89d88b",
  brightYellow: "#ebd391",
  brightBlue: "#74a8fc",
  brightMagenta: "#f2aede",
  brightCyan: "#6bd7ca",
  brightWhite: "#bac2de",
};
```

**Fonts.**

- **UI: Inter Variable** (`@fontsource-variable/inter`).
- **Mono: JetBrains Mono, the upstream file.** It is the same family the app already uses, but
  self-hosted from `fonts/webfonts/` in the JetBrains repo (Regular and Bold, about 92 KB each)
  so box drawing renders. Alternatively keep `@fontsource-variable/jetbrains-mono` and accept
  fallback borders.

**Motion.** Slightly expressive, using Material 3:

- Sheets and Dialogs enter at 350 ms with `emphasized-decelerate` (`0.05, 0.7, 0.1, 1`) and
  exit at 200 ms with `emphasized-accelerate` (`0.3, 0, 0.8, 0.15`).
- Collapsibles take 250 ms with `standard`.
- The Stage Move is a View Transition at 400 ms with `emphasized`.
- Cards may lift by 1 to 2 px on press.

This is the most animated of the four, so it relies most on the reduced-motion rule below.

## Candidate C: Rosé Pine (Dawn / Main, with Moon as an alternative dark)

**Character.** Muted, low-saturation purples and teals, "for the classy minimalist". The calmest
of the four on a phone at night, and the lowest-contrast in light mode.

**Source and licence.**

- Palette from `@rose-pine/palette` 4.0.1, `dist/css/rose-pine.css` (MIT, © mvllow).
- Role guidance from the [palette README](https://github.com/rose-pine/rose-pine-palette):
  - `base` is the primary background
  - `surface` and `overlay` are panels
  - `subtle` is medium-contrast text
  - `highlightMed` is the selection background
  - `highlightHigh` is for cursor and borders
  - accents map to terminal colours as love → red, gold → yellow, rose → cyan, pine → green,
    foam → blue, iris → magenta
- Terminal values from the official [rose-pine/alacritty](https://github.com/rose-pine/alacritty)
  `dist/*.toml` (MIT).

**Tokens.**

```css
:root {
  /* Dawn */
  --background: oklch(0.97 0.011 71.9); /* #faf4ed base */
  --foreground: oklch(0.46 0.063 289.6); /* #575279 text */
  --card: oklch(0.987 0.011 76.6); /* #fffaf3 surface */
  --popover: oklch(0.987 0.011 76.6); /* #fffaf3 */
  --primary: oklch(0.491 0.077 228); /* #286983 pine */
  --primary-foreground: oklch(0.987 0.011 76.6); /* #fffaf3 */
  --secondary: oklch(0.939 0.015 64.3); /* #f2e9e1 overlay */
  --muted: oklch(0.939 0.015 64.3); /* #f2e9e1 */
  --muted-foreground: oklch(0.577 0.046 291); /* #797593 subtle */
  --accent: oklch(0.95 0.01 58.2); /* #f4ede8 highlightLow */
  --destructive: oklch(0.599 0.107 2.7); /* #b4637a love */
  --border: oklch(0.892 0.006 31.1); /* #dfdad9 highlightMed */
  --input: oklch(0.843 0.006 334); /* #cecacd highlightHigh */
  --ring: oklch(0.617 0.074 305.7); /* #907aa9 iris */
  --sidebar: oklch(0.987 0.011 76.6); /* #fffaf3 */
  --status-live: oklch(0.491 0.077 228); /* #286983 pine */
}
.dark {
  /* Main */
  --background: oklch(0.213 0.025 291.1); /* #191724 base */
  --foreground: oklch(0.909 0.03 290); /* #e0def4 text */
  --card: oklch(0.241 0.032 289.1); /* #1f1d2e surface */
  --popover: oklch(0.271 0.042 289.2); /* #26233a overlay */
  --primary: oklch(0.776 0.095 305); /* #c4a7e7 iris */
  --primary-foreground: oklch(0.213 0.025 291.1); /* #191724 */
  --secondary: oklch(0.271 0.042 289.2); /* #26233a */
  --muted: oklch(0.241 0.032 289.1); /* #1f1d2e */
  --muted-foreground: oklch(0.654 0.044 291.2); /* #908caa subtle */
  --accent: oklch(0.251 0.026 287.6); /* #21202e highlightLow */
  --destructive: oklch(0.698 0.156 4.2); /* #eb6f92 love */
  --border: oklch(0.372 0.036 291.1); /* #403d52 highlightMed */
  --input: oklch(0.44 0.039 290.4); /* #524f67 highlightHigh */
  --ring: oklch(0.776 0.095 305); /* #c4a7e7 */
  --sidebar: oklch(0.241 0.032 289.1); /* #1f1d2e */
  --status-live: oklch(0.822 0.054 209.6); /* #9ccfd8 foam */
}
```

Pine is used as the primary in Dawn because iris on Dawn is too light for a filled button with
pale text.

**Contrast.**

|                                | Dawn | Main |
| ------------------------------ | ---- | ---- |
| foreground on background       | 6.7  | 13.4 |
| muted-foreground on background | 4.0  | 5.5  |
| destructive on background      | 3.8  | 6.1  |

In Dawn, muted text (4.0) and destructive text (3.8) are both below AA for small text. Either use
`--foreground` for small labels in light mode, or accept the scheme's intent.

**xterm.js theme.** Values from the official Alacritty port; the bright colours equal the normal
ones except `brightBlack`.

```ts
const dawn: ITheme = {
  background: "#faf4ed",
  foreground: "#575279",
  cursor: "#cecacd",
  cursorAccent: "#575279",
  selectionBackground: "#dfdad9",
  selectionForeground: "#575279",
  black: "#f2e9e1",
  red: "#b4637a",
  green: "#286983",
  yellow: "#ea9d34",
  blue: "#56949f",
  magenta: "#907aa9",
  cyan: "#d7827e",
  white: "#575279",
  brightBlack: "#9893a5",
  brightRed: "#b4637a",
  brightGreen: "#286983",
  brightYellow: "#ea9d34",
  brightBlue: "#56949f",
  brightMagenta: "#907aa9",
  brightCyan: "#d7827e",
  brightWhite: "#575279",
};
const main: ITheme = {
  background: "#191724",
  foreground: "#e0def4",
  cursor: "#524f67",
  cursorAccent: "#e0def4",
  selectionBackground: "#403d52",
  selectionForeground: "#e0def4",
  black: "#26233a",
  red: "#eb6f92",
  green: "#31748f",
  yellow: "#f6c177",
  blue: "#9ccfd8",
  magenta: "#c4a7e7",
  cyan: "#ebbcba",
  white: "#e0def4",
  brightBlack: "#6e6a86",
  brightRed: "#eb6f92",
  brightGreen: "#31748f",
  brightYellow: "#f6c177",
  brightBlue: "#9ccfd8",
  brightMagenta: "#c4a7e7",
  brightCyan: "#ebbcba",
  brightWhite: "#e0def4",
};
// Moon, a slightly lighter dark: background #232136, black #393552, green #3e8fb0,
// cyan #ea9a97, cursor #56526e, selection #44415a; the rest as Main.
```

The port's block cursor is a low-contrast `highlightHigh`. On a phone, consider `iris` instead so
the cursor is easy to find.

**Fonts.**

- **UI: Geist Variable** (`@fontsource-variable/geist`, 29 KB).
- **Mono: Geist Mono Variable** (`@fontsource-variable/geist-mono`, 23 KB plus its 6 KB
  `symbols2` subset, which carries box drawing).

This is the lightest font pair of the four and needs no self-hosted files. Both fonts are
designed together (Vercel).

**Motion.** Quiet and opacity first:

- Dialogs and Sheets fade with only a 4 to 8 px translate, 200 ms in with Tailwind `ease-out`
  and 150 ms out with `ease-in`.
- No scale.
- Collapsibles take 200 ms.
- The Stage Move is a 200 ms crossfade View Transition rather than a slide.
- The live dot "breathes" by opacity only.

This is the candidate closest to Apple's "brevity and precision" line, and it needs the least
change under reduced motion.

## Candidate D: Flexoki (Light / Dark)

**Character.** Warm paper and ink. Its author "designed [it] for reading and writing on digital
screens … inspired by analog inks and warm paper". It is the most distinctive and most
"designed" of the four, with an editorial feel that suits long Claude transcripts. Its accents
are muted, so status colours stand out less.

**Source and licence.**

- Palette and role table from [stephango.com/flexoki](https://stephango.com/flexoki):
  - `bg` and `bg-2`
  - `ui`, `ui-2` and `ui-3` for borders
  - `tx-3`, `tx-2` and `tx` for text
  - light themes use the 600 accents and dark themes the 400 accents
- MIT, © Steph Ango. The author asks that ports credit and link stephango.com/flexoki.
- Terminal values from the Kitty port in [kepano/flexoki](https://github.com/kepano/flexoki)
  (`kitty/flexoki_{dark,light}.conf`).
- Orange is the accent here because it is Flexoki's most recognisable colour. Blue (600
  `#205EA6`, 400 `#4385BE`) is the conservative swap.

**Tokens.**

```css
:root {
  --background: oklch(0.99 0.016 95.2); /* #fffcf0 paper (bg) */
  --foreground: oklch(0.17 0 0); /* #100f0f black (tx) */
  --card: oklch(0.99 0.016 95.2); /* #fffcf0 */
  --popover: oklch(0.99 0.016 95.2); /* #fffcf0 */
  --primary: oklch(0.567 0.152 45); /* #bc5215 orange-600 */
  --primary-foreground: oklch(0.99 0.016 95.2); /* #fffcf0 */
  --secondary: oklch(0.954 0.015 98.3); /* #f2f0e5 base-50 (bg-2) */
  --muted: oklch(0.954 0.015 98.3); /* #f2f0e5 */
  --muted-foreground: oklch(0.538 0.008 97.4); /* #6f6e69 base-600 (tx-2) */
  --accent: oklch(0.917 0.015 98.3); /* #e6e4d9 base-100 (ui) */
  --destructive: oklch(0.504 0.165 27.8); /* #af3029 red-600 */
  --border: oklch(0.917 0.015 98.3); /* #e6e4d9 ui */
  --input: oklch(0.881 0.014 97.5); /* #dad8ce ui-2 */
  --ring: oklch(0.658 0.154 49.3); /* #da702c orange-400 */
  --sidebar: oklch(0.954 0.015 98.3); /* #f2f0e5 */
  --status-live: oklch(0.559 0.134 122.9); /* #66800b green-600 */
}
.dark {
  --background: oklch(0.17 0 0); /* #100f0f black (bg) */
  --foreground: oklch(0.846 0.014 102.1); /* #cecdc3 base-200 (tx) */
  --card: oklch(0.223 0.002 67.7); /* #1c1b1a base-950 (bg-2) */
  --popover: oklch(0.223 0.002 67.7); /* #1c1b1a */
  --primary: oklch(0.658 0.154 49.3); /* #da702c orange-400 */
  --primary-foreground: oklch(0.17 0 0); /* #100f0f */
  --secondary: oklch(0.273 0.002 67.7); /* #282726 base-900 (ui) */
  --muted: oklch(0.223 0.002 67.7); /* #1c1b1a */
  --muted-foreground: oklch(0.617 0.008 88.7); /* #878580 base-500 (tx-2) */
  --accent: oklch(0.273 0.002 67.7); /* #282726 */
  --destructive: oklch(0.597 0.169 28.4); /* #d14d41 red-400 */
  --border: oklch(0.273 0.002 67.7); /* #282726 ui */
  --input: oklch(0.321 0.004 84.6); /* #343331 ui-2 */
  --ring: oklch(0.658 0.154 49.3); /* #da702c */
  --sidebar: oklch(0.223 0.002 67.7); /* #1c1b1a */
  --status-live: oklch(0.651 0.124 119.4); /* #879a39 green-400 */
}
```

**Contrast.**

|                                | Light | Dark |
| ------------------------------ | ----- | ---- |
| foreground on background       | 18.6  | 12.0 |
| muted-foreground on background | 5.0   | 5.2  |
| primary-foreground on primary  | 4.7   | 5.8  |
| destructive on background      | 6.2   | 4.4  |

**xterm.js theme.** Values from the Kitty port. That port maps light-theme normal colours to the
400 accents and bright colours to the 600 accents, and makes ANSI white the paper colour. Text
printed in `white` on paper is invisible, the usual light-terminal trade-off. Setting
`minimumContrastRatio: 4.5` guards against it.

```ts
const flexokiLight: ITheme = {
  background: "#FFFCF0",
  foreground: "#100F0F",
  cursor: "#100F0F",
  cursorAccent: "#FFFCF0",
  selectionBackground: "#CECDC3",
  selectionForeground: "#100F0F",
  black: "#100F0F",
  red: "#D14D41",
  green: "#879A39",
  yellow: "#D0A215",
  blue: "#4385BE",
  magenta: "#CE5D97",
  cyan: "#3AA99F",
  white: "#FFFCF0",
  brightBlack: "#6F6E69",
  brightRed: "#AF3029",
  brightGreen: "#66800B",
  brightYellow: "#AD8301",
  brightBlue: "#205EA6",
  brightMagenta: "#A02F6F",
  brightCyan: "#24837B",
  brightWhite: "#F2F0E5",
};
const flexokiDark: ITheme = {
  background: "#100F0F",
  foreground: "#CECDC3",
  cursor: "#CECDC3",
  cursorAccent: "#100F0F",
  selectionBackground: "#403E3C",
  selectionForeground: "#CECDC3",
  black: "#100F0F",
  red: "#AF3029",
  green: "#66800B",
  yellow: "#AD8301",
  blue: "#205EA6",
  magenta: "#A02F6F",
  cyan: "#24837B",
  white: "#878580",
  brightBlack: "#6F6E69",
  brightRed: "#D14D41",
  brightGreen: "#879A39",
  brightYellow: "#D0A215",
  brightBlue: "#4385BE",
  brightMagenta: "#CE5D97",
  brightCyan: "#3AA99F",
  brightWhite: "#CECDC3",
};
```

The Alacritty port in the same repo differs: its dark background is `#282726` and its white is
paper. The Kitty port matches the website's role table better (`bg` is `#100F0F`), so it is used
here.

**Fonts.**

- **UI: IBM Plex Sans Variable** (`@fontsource-variable/ibm-plex-sans`).
- **Mono: IBM Plex Mono** (`@fontsource/ibm-plex-mono`, import `400.css` and `600.css`). Its
  `symbols2` subset carries box drawing.

Plex has the slightly mechanical, typewriter feel that matches the ink-on-paper idea.

**Motion.** Print-like stillness:

- Colour and opacity changes only: 120 ms for hover and press, 180 ms crossfades for Sheets and
  Dialogs.
- Sheets still slide in from the bottom on phones, because the gesture needs it (HIG: "follows
  people's gestures"), but over 200 ms with ease-out and no overshoot.
- No lifts, no scale, no springs.

Under reduced motion, almost nothing changes.

## Shared implementation notes, whichever is picked

- **Light and dark.**
  - Keep shadcn's `:root` and `.dark` structure. Toggle `.dark` on `<html>` from
    `matchMedia('(prefers-color-scheme: dark)')` (the app already has a `matchMedia` hook in
    `web/src/hooks.ts`), with an override in Settings.
  - Set `color-scheme: light dark` and two `<meta name="theme-color" media="(prefers-color-scheme: …)">`
    tags ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/theme-color);
    theme-color itself is in Chrome Android 92+ and iOS Safari 15+ per browser-compat-data).
- **Terminal theme from tokens.**
  - Keep `themeColour()` for `background`, `foreground` and `cursor`. Make the 16 ANSI colours
    tokens too (for example `--term-red` … `--term-bright-white` under `:root` and `.dark`), so
    one CSS block per candidate drives both the UI and xterm.js.
  - On a scheme change, set `terminal.options.theme` again.
  - Consider `minimumContrastRatio: 4.5` for light mode only, since Claude Code also prints
    truecolour that no ANSI palette controls.
- **Claude Code's own theme.**
  - Light mode is only coherent if Claude Code is on `light` or `auto`.
  - Prototype `auto` through tmux, which should answer OSC 11 from xterm.js as described above.
  - If that is unreliable, start each Session with a theme matching the current scheme. Or ship a
    custom theme file per candidate (`~/.claude/themes/<name>.json` with `base: "dark"` or
    `"light"` and overrides such as `claude`, `promptBorder`, `userMessageBackground` and
    `diffAdded`/`diffRemoved` taken from the palette). This touches the owner's Claude settings,
    so it is the owner's call.
- **Font loading.** `terminalConnection.ts` probes `13px "JetBrains Mono"` before measuring
  cells. Change the probe to the new family name (Fontsource variable families end in
  " Variable"), and load the bold face too so bold is real rather than synthesised.
- **Motion tokens.** Put the chosen eases in `@theme` as `--ease-*` (for example
  `--ease-enter` and `--ease-exit`), and the durations as plain custom properties.
  `tw-animate-css` reads `--tw-duration` and `--tw-ease`, which the `duration-*` and `ease-*`
  utilities set, so the shadcn components can take them through `className` without forking.
- **Reduced motion.**
  - One global rule keeps the opacity part of every `tw-animate-css` enter and exit and drops the
    movement. The `enter`/`exit` keyframes are built from `--tw-enter-translate-x/y`,
    `--tw-enter-scale`, `--tw-enter-rotate` and their `--tw-exit-*` twins, so set those to their
    neutral values, with `!important`, inside `@media (prefers-reduced-motion: reduce)`.
  - That is MDN's "replace with a dissolve" and satisfies WCAG 2.3.3, since opacity is not
    motion.
  - View Transitions should fall back to an instant swap or a crossfade under the same query.
  - Tie `cursorBlink` to the query as well.
- **What should never animate.** The terminal itself (its resize runs `fit()` and a tmux resize),
  scrolling (wheel reports), and the keyboard-up layout change.

## Suggested next step for #57

Build the demo page as one screen in four token blocks: Pipeline, an open Sheet and a live
terminal. Use a scheme switcher (A to D, light and dark) and a "reduce motion" toggle. Then the
owner picks from what is on the screen, not from this write-up. The terminal half should run the
real Claude Code TUI in each palette, since its truecolour output, not the ANSI palette alone,
decides whether a light theme works.

## Sources

- shadcn/ui theming: <https://ui.shadcn.com/docs/theming>. Styles:
  <https://ui.shadcn.com/docs/changelog/2025-12-shadcn-create>,
  <https://ui.shadcn.com/docs/changelog/2026-03-luma>,
  <https://ui.shadcn.com/docs/changelog/2026-04-sera>,
  <https://ui.shadcn.com/docs/changelog/2026-05-rhea>
- Tailwind CSS theme variables: <https://tailwindcss.com/docs/theme>. Variants:
  <https://tailwindcss.com/docs/hover-focus-and-other-states>
- xterm.js `ITheme`: <https://xtermjs.org/docs/api/terminal/interfaces/itheme/>. Options:
  <https://xtermjs.org/docs/api/terminal/interfaces/iterminaloptions/>. Source read from the
  installed `@xterm/xterm` 6.0.0: `typings/xterm.d.ts`, `src/common/Color.ts`,
  `src/browser/Types.ts`, `src/browser/services/ThemeService.ts`,
  `src/common/InputHandler.ts`
- tw-animate-css 1.4.0, installed `dist/tw-animate.css`
- Claude Code terminal configuration and themes: <https://code.claude.com/docs/en/terminal-config>
- tmux CHANGES: <https://github.com/tmux/tmux/blob/master/CHANGES>
- Primer primitives 11.10.1 (npm `@primer/primitives`):
  `dist/css/functional/themes/{light,dark}.css`, `dist/css/{base,functional}/motion/motion.css`
- Catppuccin palette: <https://github.com/catppuccin/palette> (`palette.json`). Style guide:
  <https://github.com/catppuccin/catppuccin/blob/main/docs/style-guide.md>
- Rosé Pine palette 4.0.1 (npm `@rose-pine/palette`, `dist/css/rose-pine.css`):
  <https://github.com/rose-pine/rose-pine-palette>. Alacritty port:
  <https://github.com/rose-pine/alacritty>
- Flexoki: <https://stephango.com/flexoki>, <https://github.com/kepano/flexoki> (`kitty/`,
  `alacritty/`, `LICENSE`)
- Fontsource install docs: <https://fontsource.org/docs/getting-started/install>. Package
  tarballs from the npm registry (versions in the font table)
- JetBrains Mono: <https://github.com/JetBrains/JetBrainsMono>. Monaspace:
  <https://github.com/githubnext/monaspace>
- MDN `prefers-reduced-motion`:
  <https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion>. `font-family`:
  <https://developer.mozilla.org/en-US/docs/Web/CSS/font-family>. `theme-color`:
  <https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/theme-color>
- MDN browser-compat-data 8.1.12 (npm `@mdn/browser-compat-data`): `ui-monospace`,
  `system-ui`, `prefers-reduced-motion`, `startViewTransition`, `@starting-style`, `oklch`,
  `theme-color`
- WCAG 2.2 Understanding SC 2.3.3:
  <https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html>
- Apple HIG, Motion: <https://developer.apple.com/design/human-interface-guidelines/motion>
- Material 3 motion tokens (material-web):
  <https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-motion.scss>
- Vite static assets: <https://vite.dev/guide/assets>
- Tried and refused: AOSP `fonts.xml` on android.googlesource.com (host blocked) and
  m3.material.io (JavaScript-only page). Covered instead by browser-compat-data and material-web.

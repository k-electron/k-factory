# Motion audit: every transition and movement has to be smooth, without exception

Audited at the head of ticket 170's branch; file:line references point there. Tickets: T0 is #187 through T5, #192 (ADR 0029). Sources were read on 2026-12-10 and are listed at the end as [S1]–[S12].

**Summary.** The tokens (`web/src/index.css:135-141`) and the Sheet and Dialog timings are right. The Move slide (`moveAnimation.ts`) is the right idea. Most other things still jump. A drop snaps back before it lands. A chip's neighbours and the Metro line's arcs jump. Pages and views hard-cut. Notices push the terminal down, which resizes the Session. Sheets go empty as they close. Under reduced motion everything is set to 0 ms, but the Owner's rule asks for a gentle fade there instead.

## 1. Rules

1. **Animate only `transform` and `opacity`** (plus colour for hover and state). Never animate layout properties, and never use `transition-all`. [S3: "restrict animations to `opacity` and `transform`"]. The one exception is a Collapsible's height, at ≤ 200 ms, once checked on an iPhone.
2. **Use the existing tokens.** `open` is 300 ms, `close` 200 ms, `hover` 100 ms. Lift and press feedback use `hover`, because feedback should be brief [S1]. Exits are shorter than entrances, as in M3 (300/250 ms, 150/75 ms) [S2]. No library-default durations.
3. **Zero layout shift for each action**, stricter than CLS's 0.1 for a page [S4]. Reserve space and use skeletons sized like the content. A notice that arrives late overlays the page or comes in by transform; removing reserved space counts as a shift too [S5]. Fonts don't reflow: preload, plus metric-matched fallbacks [S5].
4. **List items glide.** Items fade in and out, and every item that moved, neighbours included, FLIPs by `transform` from its old box. A composited `translate` doesn't count toward CLS [S5].
5. **Pages and views use View Transitions** (`document.startViewTransition`) [S6]. The default is a cross-fade, and `view-transition-name` marks shared elements [S7]. Forward is a shared axis and Back plays it in reverse; unrelated content fades through [S2]. Supported in Safari/iOS 18.0, Chrome 111 and Firefox 144 [S8]; elsewhere the change is instant. Skip it when `hasUAVisualTransition` is true, because the browser already animated a swipe back [S9].
6. **Theme switches cross-fade in one frame**: the page and the terminal palette together, with CSS transitions held off.
7. **Drag tracks the finger by transform.** Lift, drop into the slot, and return on a cancel are all animated. `dropAnimation={null}` turns that off [S10]. Motion follows the gesture [S1].
8. **Reduced motion is a fade, not nothing.** Slides, scales and FLIPs become a cross-fade over `close`. The setting asks to "remove, reduce, or replace" motion, and MDN's example swaps a scale for a dissolve [S11]. It "doesn't mean the user wants no motion" [S7]. Motion is never the only signal [S1].
9. **Loading → content.** Show nothing for about 300 ms, then a skeleton the size of the content, then fade the content in over `open`. A spinner goes only inside a control (as design-language §3.3 already says).
10. **No jank.** No main-thread block over 50 ms while something animates (the long-animation-frame threshold, [S12]). Never make the Owner wait for an animation [S1].

_Docs conflict:_ design-language §1.6 ("goes to zero under reduced motion") and `e2e/motion-phone.spec.ts:152-173` (which asserts 0 s) contradict rule 8. Changing them needs an ADR, per §1.6.

## 2. Inventory and audit

Status: ✗ fails, ~ partly meets, ✓ meets.

### Board (the Workspace page, used most)

| Where                                             | Intent                                                     | Code now                                                                                                                                                                                                                                               | Status | Fix                                                                                                                                                                        |
| ------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drop a chip on a Stop                             | See the Idea land where it was put, so the Move feels done | `BoardDrag.tsx:349` has `dropAnimation={null}`. On release the overlay vanishes and the chip reappears at its old Stop (`IdeaChip.tsx:104`). It jumps to the new Stop when the server answers. `moveAnimation.ts:59` skips the slide for dropped chips | ✗      | Park the overlay where it was dropped and keep the source chip hidden until the state lands, then FLIP from there into the slot. A cancelled drop animates back on `close` |
| Lift (300 ms hold)                                | Feel the pickup. iOS Safari likely ignores `vibrate` (§5)  | The overlay appears already tilted and scaled, and `aboveTheFinger` (`BoardDrag.tsx:230`) jumps it above the finger                                                                                                                                    | ✗      | Animate from the chip's box to the lifted pose over `hover`                                                                                                                |
| A Move from a Route, the picker or another Device | See where the Idea went                                    | Only the moved chip slides (`moveAnimation.ts:66`). Its neighbours, counts and lower Stops jump, and the arcs snap (`MetroLine.tsx:199-249`)                                                                                                           | ~      | One FLIP layer for all chips and pills. Keep the old arcs until it ends, then cross-fade the SVG                                                                           |
| Idea added                                        | See it join the queue                                      | `AddIdeaForm.tsx:40`: appears and pushes the queue down                                                                                                                                                                                                | ✗      | Fade it in and FLIP the rest                                                                                                                                               |
| Flow tabs (phone)                                 | Switch line without losing place                           | `Pipeline.tsx:137-164`: instant swap, the height jumps; `transition-all` on the trigger (`ui/tabs.tsx:66`)                                                                                                                                             | ✗      | Fade through, 200 ms. Narrow the transition                                                                                                                                |
| Done fold                                         | Peek at finished Ideas                                     | `MetroLine.tsx:161-175`: Collapsible, not animated                                                                                                                                                                                                     | ✗      | Height exception (rule 1) or a fade                                                                                                                                        |
| Current chip scrolled into view (side panel)      | Keep the open Session's chip visible                       | `IdeaChip.tsx:81-83`: `scrollIntoView` jumps                                                                                                                                                                                                           | ~      | `behavior: "smooth"`                                                                                                                                                       |
| A failed drop                                     | Know why while the board stays put                         | `BoardDrag.tsx:347`: the ErrorAlert sits above the board and pushes all of it down                                                                                                                                                                     | ✗      | Overlay it under the GitHub line and fade it in                                                                                                                            |

### Navigation

| Where                                                | Intent                                  | Code now                                                                                                              | Status | Fix                                                                                                                                                               |
| ---------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home ↔ Workspace ↔ Session                           | Know where you went and how to get back | `route.ts:31-44`, `App.tsx:20-38`: hard cut                                                                           | ✗      | Wrap `navigate` and `popstate` in `startViewTransition` (with `flushSync`). Directional shared axis, the TopBar shared, skip when `hasUAVisualTransition` is true |
| A Move or Route that opens a Session (`move.ts:127`) | Land in the terminal to send the Prompt | The sheet and board vanish in one frame                                                                               | ✗      | Same transition. The chip and the Session title share a name                                                                                                      |
| First load                                           | See the app, not a blank page           | `App.tsx:13-18`: a page Spinner, then everything pops in                                                              | ✗      | TopBar plus a skeleton, then a cross-fade                                                                                                                         |
| Desktop panel                                        | Board beside the terminal               | `PipelinePanel.tsx:205`: appears once the Idea is in the state (that can lag behind a Move), and the terminal narrows | ~      | Reserve its width whenever the page is wide                                                                                                                       |
| Fonts                                                | Text doesn't reflow                     | Geist from fontsource with `font-display: swap`, no preload                                                           | ✗      | Preload, plus a `size-adjust` fallback [S5]                                                                                                                       |

### Session page

| Where                                               | Intent                                                   | Code now                                                                                                                                                                                                                                                                                                                          | Status | Fix                                                                                                                                                           |
| --------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reading ↔ Terminal                                  | Change how to read the same Session without losing place | `TerminalPage.tsx:195-199`: a lazy chunk with `fallback={null}` pops in, then a Spinner, then the content. `ReadingView.tsx:55` scrolls to the end after paint, so the top shows for one frame. The key row is dropped while reading (`:208`), which resizes the tmux Session (ADR 0023), so the TUI redraws when you switch back | ✗      | Preload the chunk. Use an opaque skeleton as the fallback. Cross-fade the panel. Scroll in `useLayoutEffect`. Keep the key row's space (`visibility: hidden`) |
| Notices (Exited, Stopped, Ended, not found, errors) | Notice the change while the screen stays put             | `:131-190`: Alerts sit in the column above the terminal, so it moves, shrinks, refits and redraws                                                                                                                                                                                                                                 | ✗      | Overlays at the top of the terminal that slide in and fade; the terminal's size stays the same                                                                |
| Reconnecting badge                                  | Know the link dropped, without a flicker                 | `:200-206`: on and off instantly. The first retry is at 500 ms (`keepConnected.ts:30`), so blips flash                                                                                                                                                                                                                            | ~      | Show after 400 ms, fade, keep up for at least 600 ms. The screen swap itself is one frame (`terminalConnection.ts:127,197`) ✓                                 |
| xterm.js mount                                      | See the Session appear                                   | Blank until the font and the first output, then whole (`terminalConnection.ts:147-216`)                                                                                                                                                                                                                                           | ~      | Fade the canvas in on first output                                                                                                                            |
| Keyboard up                                         | Type with the cursor line in view                        | `:117`: the TopBar unmounts and the page goes `fixed`; key rows swap (`:208`)                                                                                                                                                                                                                                                     | ?      | §5. Translate the TopBar away rather than removing it                                                                                                         |
| Transcript folds                                    | Peek at a tool call                                      | `TranscriptItem.tsx:18-26`: the chevron rotates ✓, the content snaps                                                                                                                                                                                                                                                              | ~      | Same as Done                                                                                                                                                  |

### Sheets, dialogs, popovers, errors

| Where                            | Intent                                                | Code now                                                                                                                                | Status | Fix                                                 |
| -------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------- |
| Idea sheet close                 | Put the detail away over its board                    | Tokens ✓ (`index.css:160-180`), but `IdeaSheet.tsx:85-87` renders `idea ? … : null`. On close it empties and collapses before it slides | ✗      | Keep the last Idea in a ref while it closes         |
| Sheet content changes while open | The sheet stays under the thumb                       | `AppSheet.tsx:28` (`max-h-[92dvh]`, automatic height): the top edge jumps                                                               | ✗      | Fixed phone detents (60% and 92%), scrolling inside |
| Swipe down to dismiss            | Close it the way it came (design-language §3.6, [S1]) | Not built                                                                                                                               | ✗      | Tracked by transform, with a velocity threshold     |
| Finish confirmation              | See the choice settle                                 | `FinishConfirmation.tsx:79-99`: the content unmounts without an exit animation                                                          | ✗      | Keep it mounted while it closes                     |
| Select, DropdownMenu             | Pick quickly                                          | `ui/select.tsx:58`, `ui/dropdown-menu.tsx:37,211`: tw-animate's 150 ms `ease`, no tokens                                                | ~      | Add their slots to the token block                  |
| ErrorAlert under a field         | Read why a save failed                                | `ErrorAlert.tsx`: appears and pushes later fields down                                                                                  | ✗      | Fade, plus the height exception or a reserved line  |

### Settings and theme

| Where                                  | Intent                    | Code now                                                                                                                                                                                                                                                       | Status | Fix                                                                                        |
| -------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------ |
| Stages and Routes reorder, add, delete | Watch the row move        | `SettingsPage.tsx:70`, `RoutesField.tsx:45`: instant                                                                                                                                                                                                           | ✗      | FLIP, plus enter and leave fades                                                           |
| "Continue" reveals Return Prompt       | See what the choice added | `SettingsPage.tsx:285`: the content below jumps                                                                                                                                                                                                                | ✗      | Disclosure animation                                                                       |
| Theme switch                           | Change appearance calmly  | `appearance.ts:46-55` toggles `.dark`. Elements with `transition-colors` or `transition-all` fade over 100 ms while the rest snaps, which looks patchy. xterm repaints separately (`terminalConnection.ts:235-238`). The first paint is right (`index.html`) ✓ | ✗      | Run `show()` and the xterm repaint in one `startViewTransition`, with transitions held off |
| Vendored `transition-all`              | —                         | `ui/button.tsx:7`, `ui/switch.tsx:19`, `ui/tabs.tsx:66`                                                                                                                                                                                                        | ✗      | Narrow it (T0)                                                                             |

## 3. Fix tickets, ordered by how often the Owner meets them on the phone

**T0 (#187). Motion foundation (first).** An ADR plus a design-language edit for rule 8. A reduced-motion fade variant in `index.css` instead of 0 s. Select and DropdownMenu on the tokens. Narrow `transition-all`. A shared `web/src/motion.ts` (`flip`, `crossfade`, `withViewTransition`). The checks in §4. _Accept:_ every animation the e2e runs observe uses allowed properties; under reduce, each is opacity-only and longer than 0 ms. _Files:_ `index.css`, `ui/button|switch|tabs.tsx`, `test/motion.test.ts`, `e2e/motion.ts`, `e2e/motion-phone.spec.ts`.

**T1 (#188). Moves on the board glide.** Drop parking, a FLIP for the whole board, lift and cancel animations, the arc cross-fade, Ideas entering and leaving, Flow tabs fading through, the drop error as an overlay. _Accept:_ a drop, a Route Move, a Move from another Device and adding an Idea each give 0 layout shift; a dropped chip never reappears at its old Stop. _Files:_ `BoardDrag.tsx`, `IdeaChip.tsx`, `moveAnimation.ts`, `MetroLine.tsx`, `Pipeline.tsx`, `AddIdeaForm.tsx`.

**T2 (#189). Pages move like pages.** View Transitions on navigation, shared elements, `hasUAVisualTransition`, a skeleton first load, the font preload and fallback. _Accept:_ each navigation runs one transition; skeleton→content shifts nothing; a Move that lands in the terminal is one transition. _Files:_ `route.ts`, `App.tsx`, `TopBar.tsx`, `PipelinePanel.tsx`, `index.css`, `index.html`.

**T3 (#190). The Session page holds still.** Overlay notices, the key row's space kept, a Reading-view cross-fade with preload and layout-effect scroll, a delayed reconnect badge, the xterm fade-in. _Accept:_ notices and Reading↔Terminal send no resize and shift nothing; a 300 ms blip shows no badge. _Files:_ `TerminalPage.tsx`, `ReadingView.tsx`, `terminalConnection.ts`.

**T4 (#191). Sheets and dialogs stay whole.** Content kept while closing, detents, swipe-to-dismiss, ErrorAlert entry. _Accept:_ the sheet's height stays the same through its close; an error doesn't move the sheet's top edge. _Files:_ `IdeaSheet.tsx`, `AppSheet.tsx`, `FinishConfirmation.tsx`, `ErrorAlert.tsx`.

**T5 (#192). Settings lists, folds and the theme.** Reorder FLIP, add and delete fades, disclosures (Done, transcript, Return Prompt), the theme cross-fade. _Accept:_ switching Appearance fires no `transitionrun` and one view transition; reordering shifts nothing. _Files:_ `SettingsPage.tsx`, `RoutesField.tsx`, `appearance.ts`, `TranscriptItem.tsx`, `MetroLine.tsx`.

## 4. Automated checks

Both Playwright projects run Chromium (`playwright.config.ts`), and the bundled chromium-1255 has LayoutShift (Chrome 77+) and long-animation-frame (Chrome 123+). Safari and Firefox have neither [S12; caniuse], so these checks cover Chromium only.

**a. Layout shift: reliable, gate it.** Sum every `layout-shift` entry, including those with `hadRecentInput`. CLS drops shifts within 500 ms of input [S4]; the Owner's rule doesn't.

```ts
// e2e/motion.ts
export async function shiftDuring(page: Page, act: () => Promise<void>, settleMs = 600) {
  await page.evaluate(() => {
    (window as any).__shifts = [];
    new PerformanceObserver((l) =>
      (window as any).__shifts.push(...l.getEntries()),
    ).observe({ type: "layout-shift" });
  });
  await act();
  await page.waitForTimeout(settleMs);
  return page.evaluate(() =>
    (window as any).__shifts.reduce((s: number, e: any) => s + e.value, 0),
  );
}
// expect(await shiftDuring(page, () => drop(chip, "Spec"))).toBeLessThan(0.001);
```

Threshold: under 0.001 per action. FLIPs and View Transitions score 0 [S5]. Run it for: drop, Route Move, adding an Idea, an error appearing, first load, Reading↔Terminal, the Exited notice, reconnect.

**b. Allowed properties: reliable, gate it.** An init script wraps `Element.prototype.animate` (the existing spec already does) and records `transitionrun` (`propertyName`) and `animationstart` (`target.getAnimations()` → `effect.getKeyframes()`). Fail on anything outside opacity, transform, translate, scale, rotate and colours. Under `page.emulateMedia({ reducedMotion: "reduce" })` [Playwright emulation], expect at least one animation, each opacity-only and longer than 0 ms. That is the runtime form of "every animation has a reduced-motion variant", and it's sturdier than parsing CSS. Wrap `document.startViewTransition` to count calls (T2, T5).

**c. Frames in flight: reliable.** As the current spec does: the sheet's height stays the same across `data-state=closed` frames (T4); the terminal box and the tmux size stay the same while a notice appears (T3, through the harness).

**d. Jank: flaky headless under `fullyParallel`, so mostly report.**

```ts
await page.evaluate(() => {
  const w = window as any;
  w.__loaf = [];
  w.__gaps = [];
  new PerformanceObserver((l) => w.__loaf.push(...l.getEntries())).observe({
    type: "long-animation-frame",
  });
  let last = performance.now();
  const tick = (t: number) => {
    w.__gaps.push(t - last);
    last = t;
    if (w.__gaps.length < 120) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
```

Gate only on a LoAF with `blockingDuration` over 100 ms during a Move, a drag or a view switch. Annotate LoAFs over 50 ms [S12] and rAF gaps over 33 ms, but don't fail on them: headless frame pacing follows CPU contention. For local profiling, `context.newCDPSession(page)` [Playwright CDPSession] with `Emulation.setCPUThrottlingRate` at 4× roughly approximates a phone.

**e. Source scan: reliable, a vitest beside `test/theme.test.ts`.** It covers `components/ui/` too and bans:

- `transition-all`;
- `transition-[…]` with width, height, top, left, margin, padding or inset;
- `animate-(collapsible|accordion)` outside an allowlist;
- `dropAnimation={null}`;
- `scrollIntoView(` without `behavior`;
- `.animate([` keyframes with layout keys;
- bare `duration-\d+` classes outside `ui/`;
- `animation-duration: 0s` or `transition-duration: 0s` inside a `prefers-reduced-motion` block. That last one enforces rule 8.

## 5. What needs a real iPhone

- Whether iOS (in Safari and in the home-screen app, `index.html:26`) animates Back on its own. If it does, check that `hasUAVisualTransition` stops a double animation.
- Keyboard up and down: the TopBar's exit, the key-row swap, and following `visualViewport` during iOS's own keyboard animation.
- Whether 60 and 120 Hz (ProMotion) actually hold during the sheet slide, the board FLIP with many chips, and View Transitions that snapshot the xterm canvas.
- Lift feel without haptics (whether `navigator.vibrate` works in iOS Safari), long-press against scroll, and the swipe-to-dismiss velocity.
- The Collapsible height exception: whether it stays smooth.
- Theme cross-fade when iOS switches appearance automatically while the page is open. The `theme-color` bar should change in step.
- iOS Reduce Motion and "Prefer Cross-Fade Transitions" both mapping to the fade variants.
- Touch-scroll glide in the terminal (`touchScroll.ts`) and rubber-banding at the ends of the Reading view.
- The Reading view following at its end (spec #232): a glide meeting iOS's momentum scroll or its bounce at the end, whether a reader stopped short by a bounce is still followed, and the keyboard opening on iOS while the view follows.
- Font swap on a cold cache over cellular.
- Decoration's loops held for minutes (Home's wash, ripples, a running Session's hairline light): frame rate, heat and battery, and that they pause when the screen locks (ADR 0046).

## Sources

- [S1] Apple HIG, Motion — https://developer.apple.com/design/human-interface-guidelines/motion
- [S2] Material Design 3 motion tokens and transition patterns, from Material Components' Motion doc. m3.material.io needs JavaScript to render, so this is the readable copy. https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md
- [S3] web.dev, How to create high-performance CSS animations — https://web.dev/articles/animations-guide
- [S4] web.dev, Cumulative Layout Shift — https://web.dev/articles/cls
- [S5] web.dev, Optimize CLS — https://web.dev/articles/optimize-cls
- [S6] MDN, Document.startViewTransition() — https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition
- [S7] Chrome for Developers, Same-document view transitions — https://developer.chrome.com/docs/web-platform/view-transitions/same-document
- [S8] Can I use, View Transitions (Safari/iOS 18.0) — https://caniuse.com/view-transitions ; WebKit, Features in Safari 18.0 — https://webkit.org/blog/15865/webkit-features-in-safari-18/
- [S9] MDN, PopStateEvent.hasUAVisualTransition — https://developer.mozilla.org/en-US/docs/Web/API/PopStateEvent/hasUAVisualTransition
- [S10] dnd-kit, DragOverlay — https://dndkit.com/legacy/api-documentation/draggable/drag-overlay/
- [S11] MDN, prefers-reduced-motion — https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- [S12] MDN, PerformanceLongAnimationFrameTiming — https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming ; Chrome, Long Animation Frames API — https://developer.chrome.com/docs/web-platform/long-animation-frames
- MDN LayoutShift — https://developer.mozilla.org/docs/Web/API/LayoutShift ; caniuse LayoutShift (Chromium only) — https://caniuse.com/mdn-api_layoutshift ; caniuse LoAF — https://caniuse.com/mdn-api_performancelonganimationframetiming
- Playwright: emulation — https://playwright.dev/docs/emulation ; CDPSession — https://playwright.dev/docs/api/class-cdpsession

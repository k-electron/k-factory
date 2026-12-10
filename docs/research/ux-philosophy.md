# UX philosophy: where each kind of information lives, and how loudly it speaks

Research for k-factory, December 2026. Nothing was built. This first round covered status and feedback only; the full philosophy is `docs/ux-principles.md` and the design language `docs/design-language.md` (#169). Claims carry a link to their primary source; anything that is a proposal or inference rather than a source's own guidance is marked **(proposal)** or **(inferred)**. The web UI was read as it stands in `web/src`, plus the uncommitted `docs/research/meters.md`.

## Answer

k-factory is used from a phone, in short visits, to supervise agents that run for a long time. So the philosophy below rests on one thing: the Owner should be able to tell at a glance what needs them, and should never have to wonder whether something happened. Fifteen principles:

1. **Every fact has one home, picked by how long it stays true.** Ephemeral facts (the result of the action just taken) sit inline next to that action until the next action or a dismiss. Durable state (a Session is Waiting, GitHub can't be read) lives in the page's own scaffold for as long as it is true. Historical facts (a Move, an exit code) go in History.
   _So in k-factory:_ no toasts. Durable state goes in the TopBar subtitle, the status line under it, the chip and the Idea sheet. History keeps what happened.
   _Sources:_ Primer toasts, Primer messaging, Carbon notification pattern.

2. **Interruption matches urgency, on four levels: ambient, glanceable, notice, blocking.** Ambient is always on and quiet. Glanceable is an icon or count on the thing itself. A notice is an Alert in the page that stays until resolved or dismissed. Blocking is a modal dialog.
   _So in k-factory:_ an AlertDialog only for a choice that must be made now or can't be undone. Everything else is ambient or glanceable, and becomes a notice only when work has stopped.
   _Sources:_ Apple interruption levels, NN/g indicators vs notifications, Carbon, calmtech.com, the CHI 2008 interruption study.

3. **Status sits on the thing, and rolls up to every place that contains it.**
   _So in k-factory:_ Waiting and Bell show on the chip, then on its Flow tab, its Workspace card and the page title. Nobody should have to open each line to find the one Idea that waits.
   _Sources:_ Primer Delegate, Warp's tab indicators, Linear's single inbox.

4. **Show what the agent is doing, and never act silently.**
   _So in k-factory:_ every Session shows its state. Every Move says what it will do before the drop and what it did in History. A Stage's Prompt is typed in but not sent (ADR 0006). The Reading view follows the conversation live.
   _Sources:_ Primer Delegate, NN/g visibility of system status.

5. **Calm by default: colour carries meaning only, appears only at thresholds, and is never the only signal.**
   _So in k-factory:_ neutral greys while all is well. Attention and danger colours only when a value crosses a line, always with an icon or words beside them.
   _Sources:_ calmtech.com, WCAG 1.4.1, Primer colour considerations, the HTML `meter` element.

6. **Nothing fails silently.** An error appears next to its cause, in plain words, keeps what the Owner typed, and offers a way forward.
   _Sources:_ NN/g heuristic 9, NN/g error-message guidelines, Primer degraded experiences.

7. **Make things reversible, and confirm only what can't be undone.** A confirmation names the item and the consequence, and its buttons say what they do.
   _So in k-factory:_ a Move needs no confirmation, since a Move back undoes it. Delete and Finish-with-running-Sessions ask first.
   _Sources:_ NN/g confirmation dialogs, NN/g heuristic 3.

8. **Feedback follows the response-time limits.** Under 0.1 s, the result is the feedback. Up to about 1 s, show nothing extra, or show the result optimistically. From 1 to 10 s, show a spinner where the result will appear. Past 10 s, say what is happening and let the Owner leave.
   _Sources:_ NN/g response times, Primer loading, Apple progress indicators, React `useOptimistic`.

9. **Degrade; don't disappear.** When the Host or GitHub can't be reached, the page says so, says how old the data is, and keeps working. Whatever the Owner types is kept.
   _Sources:_ Primer degraded experiences, calmtech.com ("work even when it fails"), ADR 0022.

10. **Two levels of disclosure, no more.** The chip leads to the sheet. A turn in the Reading view unfolds its folded tools. A meter opens a popover with its detail.
    _Sources:_ NN/g progressive disclosure, Primer Delegate (logs as progressive detail).

11. **Design for the thumb.** Primary actions go in the reachable middle and bottom of the screen, with large targets: 44 px for primary controls, never under 24 px. The whole row is the target. Every gesture has a visible, tappable equivalent.
    _Sources:_ UXmatters touch studies, NN/g Fitts's law, WCAG 2.5.8 and 2.5.5, WCAG 2.5.7, NN/g contextual swipe.

12. **The URL is the record, and Back does what the phone expects.**
    _So in k-factory:_ opening a sheet is a history entry, so Back closes it. Sheets never stack.
    _Sources:_ NN/g bottom sheets, NN/g hidden navigation, Primer Delegate (URL-addressable task state).

13. **One name per concept, in the Owner's words.**
    _So in k-factory:_ `GLOSSARY.md` is the UI's vocabulary. The same thing gets the same label and icon everywhere.
    _Sources:_ NN/g heuristics 2 and 4, WCAG 3.2.4.

14. **Motion explains a change and is never decoration. It stops under reduced motion.**
    _Sources:_ NN/g animation in UX, WCAG 2.3.3.

15. **Accessible by construction, to WCAG 2.2 AA.** Status changes reach a screen reader through `role="status"` without taking focus, and are announced only when they matter to the Owner's place or action.
    _Sources:_ WCAG 4.1.3, Primer accessible notifications, Primer toasts.

## Where each kind of information lives

| Information                            | Lifetime                                     | Attention                                     | Carried by (shadcn)                                                                                                                        |
| -------------------------------------- | -------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Session **Waiting** / **Bell**         | Durable until answered or viewed             | Glanceable, rolled up                         | Lucide icon plus sr-only words on the chip (`Button`); count `Badge` on Flow `TabsTrigger`, Workspace `Card` and TopBar; page title prefix |
| Session running, Exited, Stopped       | Durable                                      | Ambient on the chip; notice on its own page   | Status dot on the chip; one `Alert` with Carry on / Close on the Session page                                                              |
| Terminal **Reconnecting**              | Ephemeral                                    | Ambient                                       | `Badge` with `Spinner`, `role="status"` (exists)                                                                                           |
| Host unreachable or events stream lost | Durable while it lasts                       | Notice, not dismissible                       | Warning `Alert` under the TopBar: "Can't reach the Host · showing state from 2 min ago"                                                    |
| GitHub read status                     | Durable                                      | Ambient; notice-coloured on trouble           | Status line under the TopBar (exists)                                                                                                      |
| **Not synced yet** / **Not applied**   | Durable until synced / dismissed             | Glanceable on the chip, notice in the sheet   | Icon on the chip; `FieldDescription` / `Alert` with Dismiss in the sheet (exists)                                                          |
| A failed action (Move, save, delete)   | Ephemeral until the next action or a dismiss | Notice, next to the control                   | Destructive `Alert` (`ErrorAlert`) beside the control, input kept                                                                          |
| A simple action that succeeded         | None                                         | None                                          | The result itself (the chip moves)                                                                                                         |
| Loading, 1–10 s                        | Ephemeral                                    | Ambient                                       | `Spinner` or `Skeleton` in place                                                                                                           |
| Irreversible or forced choice          | Momentary                                    | Blocking                                      | `AlertDialog` naming the item; buttons named by outcome                                                                                    |
| Context fill, per Session              | Durable, changes each turn                   | Ambient; glanceable over threshold            | Compact meter in the Session TopBar; `Popover` with detail                                                                                 |
| Plan usage (5-hour, weekly)            | Durable, account-wide                        | Ambient; notice when limited                  | Compact meter on Home and Workspace TopBars; `Alert` at limit                                                                              |
| Update outcome                         | Historical, plus durable if failed           | Ambient in Settings; notice on Home if failed | Settings Version section; warning `Alert` on Home                                                                                          |
| Moves, Session opens, exit reasons     | Historical                                   | On request                                    | History section in the sheet (`ListRow`)                                                                                                   |
| What a drop would do                   | Ephemeral, during the gesture                | Glanceable                                    | Label on the `DragOverlay`, plus live-region announcements (exists)                                                                        |

Sonner, the shadcn toast, has no row. Primer avoids toasts because they fail WCAG 2.2.1, 1.3.2 and 4.1.3 and get lost ([Primer toasts](https://primer.style/accessibility/toasts/)).

## Meters (context fill and plan usage)

These follow from `docs/research/meters.md` and the principles above **(proposal)**.

- **Context fill is per Session.** It appears in the Session page's TopBar, beside the view switch, as `42%` with a thin bar. It also appears in the Idea sheet's Session section. It shows on a chip only once it crosses the threshold.
  - Read `used_percentage`, which is the share of the auto-compact window, because that is when compaction actually happens.
  - Quiet below 75%. At 75% and above, use the attention colour with the words "Compacts soon". (Superseded: the Owner set 15% for attention and 25% for danger; see `docs/design-language.md` §3.2.)
  - Reset the meter on `PostCompact`, or on `SessionStart` with `source: "compact"`.
- **Plan usage is account-wide.** It appears ambient on the Home and Workspace TopBars, and in a Settings section that shows both windows with their reset times.
  - Show the fuller of the two windows, for example `5h 62%`.
  - Use the attention colour at 75% and the danger colour at 90%.
  - Show a page-level notice Alert ("Limited until 14:20") only when a `StopFailure` with `rate_limit` arrives, because only then has work stopped.
  - The 75% step follows the 50/75/100% steps that [Vercel uses for spend alerts](https://vercel.com/docs/spend-management.md).
- **Words and colour together.** Every meter carries its number as text. Colour changes only at thresholds and always comes with an icon or words ([WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)). Low/high/optimum bands are the native [`meter`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meter) model.
- **It's a meter, not progress.** shadcn's Progress is "completion progress of a task" ([shadcn components](https://ui.shadcn.com/docs/components.md)). A level is a meter, so expose `role="meter"` with `aria-valuetext` ("62% of the 5-hour limit, resets 14:20"). That is a small styled component, allowed under principle 11 because no shadcn component carries meter semantics **(inferred)**.
- **Popover, not hover card.** shadcn's AI Elements "Context" puts this detail in a Hover Card ([shadcn Context](https://ui.shadcn.com/docs/ai-elements/base/context)). A Hover Card is "for sighted users" with a pointer, so on a phone use a `Popover` opened by tap.
- **Freshness.** A meter updates only when the status line runs. Show "as of" in the popover, and show "—" before the first reading, never 0%.

## Audit of today's UI

These gaps are ordered by impact.

1. **Failures are silent, and one loses typed text** (principles 6 and 9).
   - `AddIdeaForm.tsx` clears the title before `api.createIdea` resolves and never catches, so a failed add loses the Idea's words.
   - In `IdeaSheet.tsx`, these all discard errors: the Route buttons (`void offer.take()`), the Stage picker (`void moveIdeaTo`), and the title, notes and Issue saves (`void api.updateIdea`).
   - In `WorkspaceSettingsSheet.tsx`, rename, Overrides and delete do too.

   _Fix:_ a shared action hook that awaits, keeps the input, and shows `ErrorAlert` beside the control.
2. **A lost connection to the Host is invisible** (principles 1, 9).
   - `useAppState` in `api.ts` ignores failed state fetches (`() => {}`) and never watches the EventSource's errors. The board shows stale state as if it were live.
   - On a failed first load, `App.tsx` spins forever.

   _Fix:_ track the connection in `useAppState`. Show a non-dismissible warning `Alert` with the state's age, and on first load an `Empty` error state with Retry.
3. **Attention doesn't roll up** (principles 3, 2).
   - Waiting and Bell show only on chips. On a phone the board shows one Flow tab at a time (`Pipeline.tsx`), and `StopCount` on a tab counts Ideas, not attention.
   - `HomePage.tsx` cards show no attention. A full-screen terminal shows nothing about other Sessions. The `<title>` never changes.

   _Fix:_ a Waiting count (icon and words) on Flow tabs, on Workspace cards and in the TopBar, and an "(n) " page-title prefix.
4. **The Reading view is a snapshot** (principle 4). `ReadingView.tsx` fetches once, and its "changed" notice asks the Owner to switch views to refresh. _Fix:_ follow the Transcript live. When the Owner has scrolled up, show a "New turns" pill instead of jumping.
5. **Destructive dialogs hide their errors** (principles 6, 7).
   - `DeleteIdea.tsx` sets its error after `AlertDialogAction` has already closed the dialog.
   - The Workspace delete in `WorkspaceSettingsSheet.tsx` catches nothing, its action isn't `variant="destructive"`, and it is labelled "Delete" rather than "Delete Workspace".

   _Fix:_ use `preventDefault` until the request lands, as `FinishConfirmation.tsx` already does.
6. **Back leaves the page instead of closing the sheet** (principle 12). The open/closed state of the Idea sheet and Workspace settings lives in components, not in the URL (`route.ts`). _Fix:_ add a search param such as `?idea=` so Back closes the sheet and a sheet can be linked.
7. **Notices stack above the terminal** (principles 1, 2). `TerminalPage.tsx` can show the not-found Alert, the exited Alert, the stopped or ended Alert and a Carry-on error together, on a phone screen that is mostly keyboard. _Fix:_ one notice slot, by priority, as Primer's one-banner-at-a-time rule says.
8. **Primary actions sit out of reach and targets are small** (principle 11).
   - "+ Workspace", settings and the view switch sit in the top corners.
   - Chips are 32 px tall (`IdeaChip.tsx`), the not-found dismiss button is 32 px, and `StopCount` is 16 px of information.

   _Fix:_ put create actions under their lists, and give chips at least 44 px on a phone.
9. **A failed Update is buried** (principles 2, 9). It shows only in Settings → Version (`SettingsPage.tsx`). _Fix:_ a warning `Alert` on Home until the next good Update.
10. **GitHub trouble is coloured as danger** (principle 5). `GithubStatusLine.tsx` uses `text-destructive` for a degraded, recoverable state. _Fix:_ the attention colour, which is what Primer uses for degraded states.
11. **Dragging is undiscoverable but has an equivalent** (principle 11). A 300 ms hold with no hint. The sheet's Routes and Stage picker satisfy WCAG 2.5.7, so the fix is only a one-line hint in the Idea queue.

Already right, and worth keeping:

- The Reconnecting `Badge` with `role="status"` and kept input.
- Chip descriptions that never rely on colour alone.
- The drag announcements.
- The reduced-motion CSS.
- `Empty` states.
- Specific, outcome-named dialogs ("Keep it" / "Delete").
- Not-found notices that go to History once dismissed.

## Sources by section

**Principles 1–2 (lifetime, attention)**

- Primer, toasts: https://primer.style/accessibility/toasts/
- Primer, notification messaging: https://primer.style/product/ui-patterns/notification-messaging/
- Primer, Banner guidelines (one at a time; critical not dismissible): https://primer-docs-preview.github.com/product/components/banner/guidelines
- Carbon, notification pattern: https://carbondesignsystem.com/patterns/notification-pattern
- Apple HIG, managing notifications (Passive/Active/Time Sensitive/Critical): https://developer.apple.com/design/human-interface-guidelines/managing-notifications.md
- NN/g, indicators, validations and notifications: https://nngroup.com/articles/indicators-validations-notifications
- Calm technology principles: https://calmtech.com/
- The cost of interrupted work (CHI 2008): https://interruptions.net/literature/Mark-CHI08.pdf

**Principles 3–4 (status, agents)**

- Primer, Delegate pattern: https://primer.style/product/scenario-patterns/delegate/
- Warp, agent notifications: https://docs.warp.dev/agents/capabilities/agent-notifications/
- Linear, notifications: https://linear.app/docs/notifications
- GitHub Actions, notifications for workflow runs: https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs
- NN/g, visibility of system status: https://www.nngroup.com/articles/visibility-system-status/

**Principle 5 and meters**

- WCAG 1.4.1: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- Primer, colour considerations: https://primer.style/accessibility/design-guidance/color-considerations/
- Primer, data visualization: https://primer.style/product/ui-patterns/data-visualization/
- MDN, `meter`: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meter
- Vercel, spend management: https://vercel.com/docs/spend-management.md
- shadcn, components list: https://ui.shadcn.com/docs/components.md
- shadcn, AI Elements Context: https://ui.shadcn.com/docs/ai-elements/base/context
- shadcn, Sonner: https://ui.shadcn.com/docs/components/radix/sonner

**Principles 6–9 (errors, undo, latency, degradation)**

- NN/g, 10 heuristics: https://www.nngroup.com/articles/ten-usability-heuristics/
- NN/g, error-message guidelines: https://www.nngroup.com/articles/error-message-guidelines/
- NN/g, confirmation dialogs: https://www.nngroup.com/articles/confirmation-dialog/
- NN/g, response times: https://www.nngroup.com/articles/response-times-3-important-limits/
- NN/g, skeleton screens: https://www.nngroup.com/articles/skeleton-screens/
- Primer, loading: https://primer.style/product/ui-patterns/loading/
- Primer, degraded experiences: https://primer.style/ui-patterns/degraded-experiences
- Primer, empty states: https://primer.style/product/ui-patterns/empty-states/
- Apple HIG, progress indicators: https://developer.apple.com/design/human-interface-guidelines/progress-indicators.md
- React, `useOptimistic`: https://react.dev/reference/react/useOptimistic

**Principles 10–15 (disclosure, touch, wayfinding, naming, motion, accessibility)**

- NN/g, progressive disclosure: https://www.nngroup.com/articles/progressive-disclosure/
- UXmatters, how users hold phones: https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php
- UXmatters, design for fingers, part 3 (centre is most accurate, 7–12 mm): https://www.uxmatters.com/mt/archives/2017/07/design-for-fingers-touch-and-people-part-3.php
- NN/g, Fitts's law: https://www.nngroup.com/articles/fitts-law/
- WCAG 2.5.8 (and 2.5.5): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- WCAG 2.5.7: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
- NN/g, contextual swipe: https://www.nngroup.com/articles/contextual-swipe/
- NN/g, bottom sheets: https://www.nngroup.com/articles/bottom-sheet/
- NN/g, hidden navigation: https://www.nngroup.com/articles/hamburger-menus/
- WCAG 3.2.4: https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html
- NN/g, animation in UX: https://www.nngroup.com/articles/animation-purpose-ux/
- WCAG 2.3.3: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
- WCAG 4.1.3: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
- Primer, accessible notifications: https://primer.style/accessibility/patterns/accessible-notifications-and-messages/

Tried and not read: Material Design 3 snackbar guidelines (https://m3.material.io/components/snackbar/guidelines). The page needs JavaScript, so Material is not cited.

Local: `VISION.md`, `PRINCIPLES.md`, `GLOSSARY.md`, ADR 0006, 0020 and 0022, `docs/research/meters.md`, and `web/src` (components and hooks named above).

## Open questions

- **Waiting while away.** Should a Waiting Session reach the Owner when no page is open? A Web Push notification at Apple's "Time Sensitive" level is the only thing that would. It needs a service worker and permission, and over Tailscale it is **(unverified)**.
- **Working vs idle.** Should a chip tell "working" from "idle at the prompt"? ADR 0020 left this out. The same hooks could carry it, and principle 4 argues for it.
- **Thresholds.** Are 75% and 90% the right steps for the Owner? They were a proposal. The Owner kept 75% and 90% for plan usage and set 15% and 25% for context fill.
- **Glossary drift.** Should the Compose field the Glossary describes (#144) live in the Reading view? It isn't in `ReadingView.tsx` today.
- **Adoption.** Should these principles become an ADR, or a section in `AGENTS.md`, so future UI work is checked against them?

# What k-factory's UI ships today: an audit for a design language

Read from the repository at commit `26ce120`, 2026-12-10. Every path below is under `web/src/` unless it says otherwise; `ui/` means `web/src/components/ui/` (shadcn's registry files, which `test/theme.test.ts` exempts from its colour checks). Line numbers are the file's own.

Part 1 says what exists. Part 2 lists drift: where the code departs from its own tokens, uses two patterns for one job, breaks the voice, or misses a principle in `docs/ux-principles.md`.

---

## Part 1: what ships

### 1.1 Colour tokens

All defined in `index.css`, light on `:root` (13–79) and dark on `.dark` (81–128), mapped to Tailwind in `@theme inline` (182–225). Values are Primer's, each named in a comment (ADR 0024).

| Token                                                | Light                     | Dark                       | Primer source                                           | Used for                                                                                                                                                  |
| ---------------------------------------------------- | ------------------------- | -------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--background` / `--foreground`                      | `#ffffff` / `#1f2328`     | `#0d1117` / `#f0f6fc`      | bgColor-default / fgColor-default                       | page; repeated in `web/index.html:23` for the first frame                                                                                                 |
| `--card`, `--popover`                                | `#ffffff`                 | `#151b23`                  | bgColor-default, overlay-bgColor / bgColor-muted        | Cards, Alerts (`ui/alert.tsx:10`), Selects, the dragged chip (`components/IdeaChip.tsx:144,152`)                                                          |
| `--primary` / `--primary-foreground`                 | `#0969da` / `#fff`        | `#1f6feb` / `#fff`         | bgColor-accent-emphasis / fgColor-onEmphasis            | default Button, focus ring (`--ring`), current chip ring (`IdeaChip.tsx:103`), Smart typing on (`TerminalKeys.tsx:127`), Markdown links (`index.css:281`) |
| `--secondary`                                        | `#f6f8fa`                 | `#212830`                  | control-bgColor-rest                                    | key buttons (`TerminalKeys.tsx:78`), count badges (`MetroLine.tsx:97`), Reconnecting badge (`TerminalPage.tsx:191`)                                       |
| `--muted` / `--muted-foreground`                     | `#f6f8fa` / `#59636e`     | `#151b23` / `#9198a1`      | bgColor-muted / fgColor-muted                           | secondary text in 22 places in components; code blocks and prompt bubbles (`TranscriptItem.tsx:33,97`)                                                    |
| `--accent`                                           | `#eff2f5`                 | `#262c36`                  | control-bgColor-hover                                   | hover, the stop a chip is over (`MetroLine.tsx:151`)                                                                                                      |
| `--destructive`                                      | `#cf222e`                 | `#da3633`                  | bgColor-danger-emphasis                                 | danger buttons and badges, `ErrorAlert`, error text                                                                                                       |
| `--border`, `--input`                                | `#d1d9e0`                 | `#3d444d`                  | borderColor-default                                     | every border (`index.css:229`), the Done stretch of a Metro line (`MetroLine.tsx:330`)                                                                    |
| `--ring`                                             | = primary                 | = primary                  |                                                         | focus rings                                                                                                                                               |
| `--radius`                                           | 0.625rem                  |                            |                                                         | radius scale (`index.css:204–206`)                                                                                                                        |
| `--sidebar*` (8 tokens)                              |                           |                            | bgColor-muted, bgColor-inset                            | defined (`index.css:34–41,96,207–214`); no component uses them                                                                                            |
| `--status-live`                                      | `#1a7f37`                 | `#3fb950`                  | fgColor-success                                         | "the marker of a running Session" (`index.css:42`): the running dot (`IdeaChip.tsx:201`); also done Tickets (`TicketList.tsx:52`)                         |
| `--status-attention`                                 | `#9a6700`                 | `#d29922`                  | fgColor-attention                                       | "a Session that needs the Owner" (`index.css:44`): attention icon (`IdeaChip.tsx:249`), History badge (`IdeaSheet.tsx:523`)                               |
| `--flow-{blue,sky,purple,amber,red,green,teal,pink}` | oklch, darker (48–56)     | oklch (100–107)            | k-factory's own, held to 3:1 by `test/contrast.test.ts` | Flow dots, lines, drop borders, only through `flowColor.ts:22–53`                                                                                         |
| `--terminal-*` (19 tokens)                           | Primer ANSI light (60–78) | Primer ANSI dark (109–127) | color-ansi-*                                            | xterm.js palette, read in `terminalConnection.ts:52–58`                                                                                                   |

Guards: `test/theme.test.ts` fails on any hex colour or Tailwind palette colour outside `ui/`; `test/contrast.test.ts` checks each Flow and status token in both Appearances.

Not defined: a danger _foreground_ (Primer's fgColor-danger), any muted or emphasis background or border for attention, success or danger, a `-foreground` for destructive, `chart-*`.

### 1.2 Type

- Families: Geist Variable for UI (`index.css:3,183`); Monaspace Neon for code and terminal (`index.css:185`, vendored at `fonts/monaspace-neon.css`, imported in `main.tsx:1`). The terminal sets its own copy of the stack and size: `terminalConnection.ts:130–132` (`"Monaspace Neon", ui-monospace, Menlo, monospace`, 13 px).
- Sizes in components: body inherits 16 px; `text-sm` (14) in 6 files; `text-xs` (12) in 10 files; `text-[10px]` in `MetroLine.tsx:97,349`; Markdown headings 1.25rem / 1.125rem / 1rem (`index.css:259–268`); code at 0.85em (`index.css:292`).
- Weights: 400; `font-medium` (500) for section titles, stop pills, tool names; `font-semibold` (600) only in `TopBar.tsx:27` and Markdown headings (`index.css:256`).
- `font-mono` for paths and Prompts: `HomePage.tsx` (folder), `WorkspaceSettingsSheet.tsx` (folder), `SettingsPage.tsx:102,341`, `TranscriptItem.tsx`.

### 1.3 Spacing and radius

- Spacing is Tailwind's 4 px scale; no named spacing tokens. Page padding `p-3`; sheet body `gap-5 px-4` (`AppSheet.tsx:29`); safe areas via `env(safe-area-inset-*)` in `TopBar.tsx:18`, `AppSheet.tsx:29`, `HomePage.tsx`, `WorkspacePage.tsx`, `SettingsPage.tsx:64`, `TerminalKeys.tsx:111`.
- Radius: `--radius` 0.625rem gives `rounded-sm/md/lg` = 6/8/10 px (`index.css:204–206`). In use: `rounded-full` (stop pills, dots, badges), `rounded-md` (buttons, inputs, chips), `rounded-lg` (Alerts, dialogs, prompt bubble), `rounded-xl` (Cards, `ButtonCard.tsx:34`), plain `rounded` (`TranscriptItem.tsx:33`), and fixed rems in Markdown (`index.css:294,300`).
- Bar heights: TopBar `h-14` (`TopBar.tsx:18`).

### 1.4 Motion

- Tokens (`index.css:135–141`): open 300 ms `cubic-bezier(0.3, 0.8, 0.6, 1)`, close 200 ms `cubic-bezier(0.7, 0.1, 0.75, 0.9)`, hover 100 ms, made Tailwind's default transition (`index.css:184`). All three go to 0 under reduced motion, and a blanket rule zeroes every animation and transition (`index.css:143–158`).
- Applied to Sheet, Dialog, AlertDialog and their overlays by `data-slot` (`index.css:164–180`).
- The Move slide: a chip slides from its old Stop with the open duration and easing (`moveAnimation.ts:18–24,66–72`); not after a drop (`DROPPED_MS = 3000`, line 13).
- Other motion: Spinner `animate-spin` (`ui/spinner.tsx`); chevrons rotate (`MetroLine.tsx:144`, `TranscriptItem.tsx:19–20`); dimming and lighting of Stops during a drag (`MetroLine.tsx:149,154–156`); the dragged chip tilted `rotate-2 scale-105` (`IdeaChip.tsx:152`); no drop animation (`BoardDrag.tsx:158`).

### 1.5 Icons (lucide-react)

`size-4` by default (from `ui/button.tsx:7`); `size-3.5` on chips and the status line; `size-3` for small chevrons; `size-6` for the loading spinner (`App.tsx:16`). The vocabulary:

| Meaning                           | Icon                                | Where                                                        |
| --------------------------------- | ----------------------------------- | ------------------------------------------------------------ |
| Waiting / Bell                    | MessageCircleQuestion / BellRing    | `attention.ts:10–13`                                         |
| Running / Finished                | filled / ringed dot (no icon)       | `IdeaChip.tsx:198–204`                                       |
| Waits on an issue                 | Lock                                | `IdeaChip.tsx:188`, `IdeaSheet.tsx:201`, `TicketList.tsx:44` |
| Not synced yet                    | CloudUpload                         | `IdeaChip.tsx:191`                                           |
| Not applied / unknown stage label | TriangleAlert                       | `IdeaChip.tsx:194`, `IdeaSheet.tsx:300`                      |
| GitHub read / trouble / local     | CloudCheck / CloudAlert / HardDrive | `GithubStatusLine.tsx:6`                                     |
| Ticket done / open                | CircleCheck / CircleDashed          | `TicketList.tsx:44`                                          |
| Carry on                          | RotateCcw                           | `TerminalPage.tsx:103`, `IdeaSheet.tsx:486`                  |
| Terminal view                     | SquareTerminal / TerminalSquare     | `TerminalPage.tsx:250`, `IdeaSheet.tsx:368,555`              |
| Reading view                      | BookOpen                            | `TerminalPage.tsx:243`                                       |
| Start Session                     | Play                                | `IdeaSheet.tsx:388`                                          |
| Stop / Close Session              | Square                              | `IdeaSheet.tsx:564`                                          |
| Settings (Pipeline and Workspace) | Settings2                           | `HomePage.tsx:39`, `WorkspacePage.tsx:42`                    |
| Add                               | Plus                                | 5 files                                                      |
| Delete / Remove                   | Trash2                              | 4 files                                                      |
| Back                              | ArrowLeft                           | `TopBar.tsx:21`                                              |
| Dismiss                           | X                                   | `TerminalPage.tsx:139`                                       |

### 1.6 Where status, notices and overlays appear

- **Status on the thing**: the chip carries Flow dot, Lock, CloudUpload, TriangleAlert, attention icon and running dot, with all of it in words in a hidden description (`IdeaChip.tsx:65–79,115–119,181–205`). Counts per Stop and per Flow tab (`MetroLine.tsx:95–101`, `Pipeline.tsx:151`) count Ideas, not attention.
- **Status lines**: GitHub line under the Workspace TopBar, `role="status"` (`GithubStatusLine.tsx:13–23`); TopBar subtitles (`TerminalPage.tsx:117–123`, `WorkspacePage.tsx:32`).
- **Badges**: Missing (`HomePage.tsx:83`), counts (`MetroLine.tsx:97`), Reconnecting with Spinner (`TerminalPage.tsx:191–194`), Session state, attention and Finished in History (`IdeaSheet.tsx:517–528`), Launch options (`IdeaSheet.tsx:400`).
- **Alerts** (`ui/alert.tsx`, always `role="alert"`, line 29): `ErrorAlert` (destructive variant, description only, `ErrorAlert.tsx:4–10`) used in 11 places; plain Alerts for Waits on (`IdeaSheet.tsx:200`), conversation not found, exited, stopped, ended (`TerminalPage.tsx:129,145,162,170`) and the Reading view's notices (`ReadingView.tsx:71`); destructive Alert for Not applied (`IdeaSheet.tsx:299`).
- **Inline field text**: Issue errors as `FieldDescription` (`IdeaSheet.tsx:275–286`).
- **Sheets**: Idea sheet (`IdeaSheet.tsx:84`), Workspace settings (`WorkspaceSettingsSheet.tsx`); bottom on a phone, right elsewhere, `max-h-[92dvh]` (`AppSheet.tsx:15–19`).
- **Dialogs**: New Workspace (`NewWorkspaceDialog.tsx`). **AlertDialogs**: Delete Idea (`DeleteIdea.tsx`), Finish with running Sessions (`FinishConfirmation.tsx`), Remove Stage (`SettingsPage.tsx:234–261`), Delete Workspace (`WorkspaceSettingsSheet.tsx`).
- **Popovers**: none; there is no `ui/popover.tsx`. **Toasts**: none (no Sonner). **Skeletons**: none.
- **Empty states**: `Empty` on Home (`HomePage.tsx:49–65`) and in the Reading view (`ReadingView.tsx:78–82`).
- **Loading**: full-page Spinner before the state arrives (`App.tsx:13–18`); Reading view Spinner (`ReadingView.tsx:76`); busy buttons are only disabled, with no spinner (`IdeaSheet.tsx:387`, `NewWorkspaceDialog.tsx`, `AddDecision.tsx`).

### 1.7 Interaction

- **Drag**: mouse after 6 px, touch after a 300 ms hold with 8 px tolerance, keyboard with Space (`BoardDrag.tsx:85–97`); a 10 ms buzz on pickup (`BoardDrag.tsx:125`); the chip rides 16 px right and 28 px above the finger (`BoardDrag.tsx:44–45`) and says what the drop does (`IdeaChip.tsx:129–160`); reachable Stops light in the Flow colour, others go to 40% (`MetroLine.tsx:149–156`). The visible tap for the same Move is the Idea sheet's Routes and Stage picker (`IdeaSheet.tsx:209–244`).
- **Long-press**: the chip suppresses the context menu and iOS callout so a hold becomes a drag (`IdeaChip.tsx:99,103`).
- **Swipe**: none of its own; the terminal scrolls by touch in `touchScroll.ts` (`TerminalPage.tsx:181–183`).
- **Back**: pages are URLs (`route.ts:4–15`); TopBar Back calls `navigate` (`TopBar.tsx:19–22`). Sheets and dialogs are component state (`Pipeline.tsx:41`, `WorkspacePage.tsx:27`), not history entries.
- **Breakpoints**: phone under 768 px, wide from 1024 px (`hooks.ts:16–26`).

### 1.8 Touch target sizes

| Control                                  | Size                                                   | Where                                                                       |
| ---------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Default Button, Input, Select, Tabs list | 36 px (`h-9`)                                          | `ui/button.tsx:21`, `ui/input.tsx:10`, `ui/select.tsx:33`, `ui/tabs.tsx:28` |
| `size="sm"` Button                       | 32 px                                                  | `ui/button.tsx:23`                                                          |
| Icon Button                              | 36 px; Stage and Route rows widen to 40 px (`size-10`) | `SettingsPage.tsx:217,227,239`, `RoutesField.tsx:111,121,131`               |
| Appearance choice                        | 44 px (`min-h-11`)                                     | `AppearanceCard.tsx:37`                                                     |
| Whole Card as a button                   | Card height                                            | `ButtonCard.tsx`                                                            |

### 1.9 UI text

- Sentence case for labels, headings, buttons; capitalised glossary nouns (Idea, Session, Stage, Workspace, Flow, Prompt).
- Verb-first buttons: "Start Session", "Carry on", "Add Stage", "Delete Idea", "Stop its Sessions".
- Status lines without a closing full stop ("Read GitHub 3 min ago", `githubStatus.ts:28`); descriptions with one.
- Confirmations name the item and the consequence ("Delete “title”?", "The Idea and its History go. This can't be undone.", `DeleteIdea.tsx:37–39`).
- Server errors shown in the server's words (`ErrorAlert.tsx:3`, `api.ts:30`).
- Placeholders as hints: "Drop an Idea…", "What needs deciding?", "Anything Claude should know".

---

## Part 2: drift

### 2.1 Hard-coded values where a token or scale exists

1. `MetroLine.tsx:97` and `:349`: `text-[10px]`, below Tailwind's smallest type step and under Apple's 11 pt minimum.
2. `MetroLine.tsx:338–339,353`: stroke widths 3, 1.5, 4 and dash `5 4` are literals; `MetroLine.tsx:196–197` arc offsets 12/8 and 22/16 px; `MetroLine.tsx:291` assumes 6 px per character.
3. `BoardDrag.tsx:44–45`: lift offsets 16 and 28 px; `BoardDrag.tsx:86–87` drag thresholds 6 px, 300 ms, 8 px; `moveAnimation.ts:11,13` 1000 and 3000 ms. Behaviour constants, not motion tokens.
4. `moveAnimation.ts:22`: falls back to `"ease-out"`, not the close or open easing token.
5. `terminalConnection.ts:130–132`: font stack and 13 px repeated, apart from `--font-mono` (`index.css:185`), with a different fallback list (no `SFMono-Regular`).
6. `index.css:286,294–295,300–301,315`: Markdown border 3 px, radii 0.25rem and 0.375rem and paddings in rems, outside the `--radius` scale.
7. `TranscriptItem.tsx:33` code block (`rounded p-2 text-xs`) and `index.css:297–301` Markdown `pre` (0.375rem radius, 0.5rem 0.75rem padding): two code-block styles in one view.
8. `ui/sheet.tsx:32`, `ui/dialog.tsx:35`, `ui/alert-dialog.tsx:34`: overlay `bg-black/50`; `ui/button.tsx:13`, `ui/badge.tsx:14`: `text-white` on destructive. Palette colours the theme test skips because they sit in `ui/`.
9. `RouteLabel.tsx:9` (`opacity-70`), `PipelinePanel.tsx:28` (`bg-muted/20`), `ButtonCard.tsx:14` (`hover:bg-accent/40`), `MetroLine.tsx:156` (`opacity-40`): ad-hoc alpha for "quieter" and "dimmed".
10. `ui/select.tsx:58` (and `ui/dropdown-menu.tsx`): Select content animates with the registry's own timing; it is not in the motion override list (`index.css:164–171`), so it does not take the open/close tokens (reduced motion still stops it).

### 2.2 Tokens used against their meaning

11. `GithubStatusLine.tsx:18`: GitHub trouble in `text-destructive`. The principles table gives the GitHub status line "attention colour on trouble"; `docs/research/ux-philosophy.md:136` flagged this.
12. `IdeaChip.tsx:194` and `IdeaSheet.tsx:299`: Not applied and an unknown `stage:` label shown in danger colour (TriangleAlert, destructive Alert) though GitHub's value was kept and nothing failed.
13. `TicketList.tsx:52`: `text-status-live` for a done Ticket. `index.css:42` defines `--status-live` as "the marker of a running Session", so green means two things.
14. `index.css:29`: `--destructive` is Primer's _background_ emphasis value but is used as text colour (`text-destructive` in `DeleteIdea.tsx:31`, `GithubStatusLine.tsx:18`, `IdeaChip.tsx:194`, `TranscriptItem.tsx:72`, and `ui/alert.tsx:19`).
15. `IdeaSheet.tsx:523`: `border-status-attention`, a foreground token drawn as a border.
16. `TerminalKeys.tsx:127`: Smart typing "on" restyled with `bg-primary`, while every other toggle shows on with `--accent` (`ui/toggle.tsx`).
17. `IdeaChip.tsx:103`: the current Idea is marked with `ring-primary`, the same colour as keyboard focus (`--ring` = `--primary`, `index.css:32`).

### 2.3 Two ways for one job

18. **Errors.** `ErrorAlert` above the button (`IdeaSheet.tsx:386`, `NewWorkspaceDialog.tsx:83`, `SettingsPage.tsx:148`), below it (`AddDecision.tsx:79`), at the top of the card (`SettingsPage.tsx:266`), above the whole board (`BoardDrag.tsx:156`), inside a History row (`IdeaSheet.tsx:539`), as plain field text (`IdeaSheet.tsx:276,284`), and in red text (`TranscriptItem.tsx:72`).
19. **Notices on the Session page.** Up to four Alerts stack (`TerminalPage.tsx:128–179`), against "at most one notice shows at a time in a place" (`docs/ux-principles.md:67`); also flagged as item 7 in `docs/research/ux-philosophy.md:129`.
20. **Alert anatomy.** Some Alerts have an icon and a title (`IdeaSheet.tsx:200–204`), some a title only (`TerminalPage.tsx:145–147`, `ReadingView.tsx:71–74`), some a description only (`TerminalPage.tsx:129–131`, `ErrorAlert.tsx:7–8`).
21. **Dismiss.** An icon X button (`TerminalPage.tsx:132–140`) and a text "Dismiss" button (`IdeaSheet.tsx:315–322`).
22. **Danger buttons.** Delete Idea: outline with red text (`DeleteIdea.tsx:31`); Delete Workspace: destructive variant (`WorkspaceSettingsSheet.tsx:95`); Remove Stage and Remove Route: ghost icon (`SettingsPage.tsx:236–243`, `RoutesField.tsx:128–136`).
23. **Confirm buttons.** Delete Idea's action is destructive (`DeleteIdea.tsx:45`); Delete Workspace's and Remove Stage's are default blue (`WorkspaceSettingsSheet.tsx:109`, `SettingsPage.tsx:256`). Cancel reads "Keep it" (`DeleteIdea.tsx:44`) or "Cancel" (`FinishConfirmation.tsx:92`, `SettingsPage.tsx:255`).
24. **Confirm or not.** Removing a Stage asks first (`SettingsPage.tsx:234`); removing a Route does not (`RoutesField.tsx:133`).
25. **Dialog titles.** Curly-quoted name (`DeleteIdea.tsx:37`) and bare name (`FinishConfirmation.tsx:82`, `SettingsPage.tsx:247`, `WorkspaceSettingsSheet.tsx`).
26. **Single choice.** ToggleGroup for Appearance and view (`AppearanceCard.tsx:27`, `TerminalPage.tsx:233`); Tabs for Session policy (`SessionPolicyField.tsx:28–34`).
27. **Disclosure.** ChevronDown rotating 180° (`MetroLine.tsx:144`) and ChevronRight rotating 90° (`TranscriptItem.tsx:19–20`).
28. **Section headings in one sheet.** `h2 font-medium` at body size (`IdeaSheet.tsx:361,434`), `h3 font-medium text-sm` (`TicketList.tsx:28`), a `FieldLegend` (`AddDecision.tsx`); Settings uses `CardTitle text-sm` with `aria-level={2}` (`SettingsSection.tsx:31`, `SettingsPage.tsx:209`).
29. **Same icon, two things.** Settings2 opens global Settings (`HomePage.tsx:36–39`) and Workspace settings (`WorkspacePage.tsx:39–42`).
30. **Same thing, two icon names.** `SquareTerminal` (`TerminalPage.tsx:1`) and `TerminalSquare` (`IdeaSheet.tsx:7`).
31. **Time.** Relative in status lines (`ago.ts`), absolute `toLocaleString()` in History (`IdeaSheet.tsx:470`).
32. **Busy state.** Disabled button with no spinner (`IdeaSheet.tsx:387`) versus Spinner in a Badge (`TerminalPage.tsx:191–194`).

### 2.4 Failures that pass silently (principle 6)

33. `AddIdeaForm.tsx:14–15`: the title is cleared before `createIdea` and a failure is not caught, so the typed text is lost.
34. `IdeaSheet.tsx:188` (title, notes, Issue saves), `:218` (Route buttons), `:231` (Stage picker), `:319` (Dismiss), `:562` (Stop/Close Session): promises voided with no error shown.
35. `WorkspaceSettingsSheet.tsx:65` (rename), `:85` (Overrides), `:112` (delete): same.
36. `TerminalPage.tsx:154`: Close on an exited Session, same.
37. `DeleteIdea.tsx:42–45`: the error is rendered inside the AlertDialog, but `AlertDialogAction` closes the dialog on click unless the handler calls `preventDefault` (as `FinishConfirmation.tsx:61–62` does), so a failed delete shows nothing.
38. `api.ts:131`: a failed state fetch is swallowed; there is no Host-unreachable notice (principle 9 and the table's "Warning `Alert` under the TopBar, with the data's age").

### 2.5 Text that breaks the voice or the glossary

39. "Restart this Session" (`ReadingView.tsx:14`): GLOSSARY says avoid "restart" (use Carry on).
40. "terminal" for a Session or its Terminal view: "Its terminal still works" (`ReadingView.tsx:16`), "Its terminal still shows it" (`:20`), "Switch to the terminal" (`:24`), "its terminal is gone" (`ending.ts:14`), button "Terminal" (`IdeaSheet.tsx:368`), "Open terminal" (`IdeaSheet.tsx:552`). GLOSSARY: Session, avoid "terminal"; the view is the Terminal view.
41. "This Session has ended" (`TerminalPage.tsx:171`): "ended" is not one of Exited, Stopped, Closed.
42. "your Mac" / "the Mac" (`NewWorkspaceDialog.tsx:53,70`, `WorkspaceSettingsSheet.tsx:103`, `githubStatus.ts:14`) beside "the Host" (`ending.ts:14`, `version.ts:22`).
43. "Pipeline settings" (`HomePage.tsx:36`) opens a page titled "Pipeline", subtitle "Global settings" (`SettingsPage.tsx:60–61`), which also holds Appearance and Version.
44. "Check the connection and try again." (`ReadingView.tsx:30`) with no retry control; "Open the Idea to continue its conversation." (`TerminalPage.tsx:172`) with no link to the Idea.
45. Placeholder voice varies: "Its name" (`SettingsPage.tsx:135`), "Its name (optional)" (`RoutesField.tsx:186`), "The folder's name" (`NewWorkspaceDialog.tsx`), "Drop an Idea…" (`AddIdeaForm.tsx:21`).
46. Full stops: status strings end without one (`githubStatus.ts:14,22,27,28`, `version.ts:14,22,30`) while some field descriptions add one after interpolated server text (`IdeaSheet.tsx:284`).

### 2.6 Controls under 44 px

Principle 11: 44 px for main controls, never under 24 px.

Under 24 px:

47. Sheet and Dialog close buttons: a bare 16 px icon with no padding (`ui/sheet.tsx:71–72`, `ui/dialog.tsx:64–68`).
48. Ticket number links: `h-auto p-0 text-xs`, about 16 px tall (`TicketList.tsx:67`).

24 to 43 px:

49. Idea chip, the board's main control: `min-h-8`, 32 px (`IdeaChip.tsx:23`).
50. Done stop toggle: `h-7`, 28 px (`MetroLine.tsx:149`).
51. Terminal key rows: `size="sm"`, 32 px tall (`TerminalKeys.tsx:79,124`).
52. Carry on and Close on the Session page: 32 px (`TerminalPage.tsx:102,151–153`); Dismiss 32 px (`:135`).
53. History row icon buttons (Carry on, Open terminal, Stop): `size-8`, 32 px (`IdeaSheet.tsx:481,551,560`); "Terminal" button 32 px (`:363–365`); Dismiss Not applied 32 px (`:316–317`).
54. Home "+ Workspace": 32 px (`HomePage.tsx:41`).
55. Reading/Terminal switch: `min-h-9`, 36 px (`TerminalPage.tsx:242,248`); folded transcript rows 36 px (`TranscriptItem.tsx:19`).
56. Every default Button, Input, Select, Tabs trigger and icon Button: 36 px (`ui/button.tsx:21,25`, `ui/input.tsx:10`, `ui/select.tsx:33`, `ui/tabs.tsx:28`), which includes Back (`TopBar.tsx:20`), Start Session (`IdeaSheet.tsx:387`), Add Idea (`AddIdeaForm.tsx:25–27`) and the Stage picker (`IdeaSheet.tsx:233`).
57. Stage and Route move/remove buttons: 40 px (`SettingsPage.tsx:217,227,239`, `RoutesField.tsx:111,121,131`); the comment at `SettingsPage.tsx:212` calls them "thumb-sized".

The one control at 44 px is the Appearance choice (`AppearanceCard.tsx:37`).

### 2.7 Principles with no carrier in the code yet

58. Principle 3, roll-up: Stop and Flow-tab counts count Ideas (`Pipeline.tsx:69,151`); the Workspace card shows queue and Pipeline counts only (`HomePage.tsx:90–91`); `document.title` is never set (`web/index.html:28` is static).
59. Principle 12, URL is the record: the Idea sheet and Workspace settings open from component state (`Pipeline.tsx:41`, `WorkspacePage.tsx:27`); `route.ts:4–8` has no sheet routes, so Back leaves the page rather than closing the sheet.
60. Principle 10 and the table: "a meter opens a popover" and Context-fill and Plan-usage meters: no meter or `ui/popover.tsx` exists.
61. Principle 15: a Spinner with `role="status"` sits inside a Badge with `role="status"` (`TerminalPage.tsx:191–192`, `ui/spinner.tsx:7`); every Alert is `role="alert"` (`ui/alert.tsx:29`), including ambient ones such as Waits on (`IdeaSheet.tsx:200`).
62. GLOSSARY's Compose field (#144) has no component under `components/`.

# k-factory feature inventory (as built)

Read-only inventory of every screen and feature the Owner can see or do in the web UI, from the
repository at commit `26ce120`. Paths are relative to `web/src/` unless they
start with `src/`, `docs/` or `web/`. Words follow `GLOSSARY.md`. Factual only: no judgements or
recommendations.

Conventions used below:

- **Phone** = viewport `max-width: 767px` (`hooks.ts:15-18`). **Wide** = `min-width: 1024px`
  (`hooks.ts:20-26`). Between the two (tablet portrait, 768-1023px) is called **mid** here.
- **Taps from Home** counts taps/steps starting on the Home page (`/`). Typing is counted as one
  step per field.
- **URL** notes whether the state is in the address and what the browser Back button does.
  There are exactly four addresses (`route.ts:10-16`): `/` Home, `/settings`, `/w/:id`
  Workspace, `/s/:id` Session. `navigate()` always `pushState`s a new entry (`route.ts:31-34`);
  browser Back is a `popstate` that re-reads the path (`route.ts:36-44`). Nothing else (Sheets,
  Dialogs, Tabs, toggles, collapsibles) writes to the URL.
- "none" in a states list means the code has no handling for that state.

Entry count: 54 (numbered 1-52, plus 35a and 36a).

---

## A. App shell and navigation chrome

### 1. App loading screen

- **Where:** every route, before the first state arrives. `App.tsx:13-19`.
- **Sees/does:** a centred `Spinner` (size-6). No text. No action.
- **States:** loading = spinner. Error: `useAppState` swallows a failed `GET /api/state`
  (`api.ts:130-132`, `() => {}`), so a Host that can't be reached on first load leaves the
  spinner up indefinitely; no message. Offline/Host lost: none. Empty/first run/success: n/a.
- **URL/Back:** shown for any of the four paths.
- **Phone vs wide:** same.

### 2. Live state updates (all pages)

- **Where:** `api.ts:124-145`.
- **Sees/does:** nothing visible. State is fetched once, then re-fetched on every server
  `changed` event (`EventSource("/api/events")`, `api.ts:134-135`) and when the page becomes
  visible again (`api.ts:136-138`). Changes from another Device appear without a reload.
- **States:** error/offline: a failed refetch is ignored (`api.ts:131`) and the page keeps its
  last state with no indicator; an `EventSource` drop has no handler. Loading after first load:
  none shown.
- **URL/Back:** n/a. **Phone vs wide:** same.

### 3. TopBar (header on every page)

- **Where:** `components/TopBar.tsx:6-37`; used by Home, Workspace, Settings, Session.
- **Sees/does:** a 56px (`h-14`) bar with safe-area top padding (`TopBar.tsx:18`): optional ghost
  icon `Button` "Back" with ArrowLeft (`TopBar.tsx:19-22`), else an 8px spacer (`:24`); a
  truncated `h1` title (`:27`) and optional truncated muted subtitle (`:28-32`); an actions slot
  on the right (`:34`).
- **States:** none of its own.
- **URL/Back:** the in-app Back button calls `navigate()` to a fixed parent (Workspace → Home,
  Settings → Home, Session → its Workspace, or Home when the Idea is unknown), which pushes a new
  history entry rather than going back (`WorkspacePage.tsx:34`, `SettingsPage.tsx:62`,
  `TerminalPage.tsx:61-64`).
- **Phone vs wide:** same. On the Session page on a phone the bar is removed while the
  on-screen keyboard is up (`TerminalPage.tsx:114`).

### 4. App Sheet container (shared by every Sheet)

- **Where:** `components/AppSheet.tsx:10-35`.
- **Sees/does:** shadcn `Sheet` content from the **bottom** on phone, from the **right** otherwise
  (`AppSheet.tsx:17`), max 92dvh tall, scrolling, `sm:max-w-lg` (`:18`); body pads for the home
  indicator (`:29`). shadcn's default X close button is shown (`components/ui/sheet.tsx:44,70-74`);
  tap outside / Escape also closes (Radix default).
- **URL/Back:** not in URL; browser Back leaves the page underneath (the Sheet is not a history
  entry).

### 5. Routing to an unknown Workspace id

- **Where:** `App.tsx:28-33`.
- **Sees/does:** `/w/<unknown>` renders nothing and immediately `navigate`s Home.
- **URL/Back:** the redirect is a `pushState` (`route.ts:32`), so the unknown `/w/…` entry stays
  in history behind Home.

### 6. Appearance applied before first paint

- **Where:** `web/index.html:8-25`; `appearance.ts:46-74`; `main.tsx:8`.
- **Sees/does:** the page draws light or dark from the first frame per this Device's stored
  choice or its colour scheme; browser bar colour (`theme-color`) follows (`appearance.ts:51-53`).
  Follows a Device scheme change live (`appearance.ts:69-74`). The terminal palette repaints in
  place (`terminalConnection.ts:234-238`).
- **States:** storage unavailable → falls back to following the Device (`appearance.ts:35-37`).

---

## B. Home

### 7. Home page (Workspaces list)

- **Where:** `/`, `components/HomePage.tsx:21-111`.
- **Sees/does:** TopBar title "k-factory", subtitle "Workspaces" (`HomePage.tsx:28-30`); actions:
  ghost icon `Button` "Pipeline settings" (Settings2) → `/settings` (`:33-40`), and a small
  `Button` "+ Workspace" → New Workspace Dialog (`:41-43`). Body: a list of Workspace cards
  (entry 8).
- **States:** first run / empty: shadcn `Empty` with FolderGit2 icon, "No Workspaces yet", "Point
  a Workspace at a project folder, then drop Ideas into its Idea queue.", and a `Button` "+ New
  Workspace" (`HomePage.tsx:48-65`). Loading: entry 1. Error/offline: none.
- **Taps from Home:** 0.
- **URL/Back:** `/`. Home has no TopBar Back (`HomePage.tsx:28-46`, no `onBack`).
- **Phone vs wide:** one column on phone; two columns from `md` (`HomePage.tsx:67`), max-w-3xl.

### 8. Workspace card

- **Where:** `HomePage.tsx:68-97`; `components/ButtonCard.tsx:10-40`.
- **Sees/does:** a `Card` whose whole area is one button (`ButtonCard`/`ButtonCardTrigger`, hit
  area via `after:inset-0`, `ButtonCard.tsx:24-40`). Shows the Workspace name (`HomePage.tsx:79-81`),
  a red `Badge` (destructive) "Missing" for a Missing Workspace (`:82-84`), the folder in mono xs
  truncated (`:86-88`), and "N in the Idea queue · M on the Pipeline" (`:89-92`). Done count is
  computed (`:73`) but only subtracted, not shown. Tap → `/w/:id` (`:23-24,79`).
- **States:** Missing = Badge. No Waiting/Bell, running, GitHub or Not synced indication on the
  card (no such fields read in `HomePage.tsx:68-97`).
- **Taps from Home:** 1 to open.
- **URL/Back:** opens `/w/:id` (pushState); Back returns to `/`.
- **Phone vs wide:** 1 or 2 columns (entry 7).

### 9. New Workspace (create)

- **Where:** `components/NewWorkspaceDialog.tsx:16-93`, opened from `HomePage.tsx:41-43` or the
  empty state `:61-63`.
- **Sees/does:** shadcn `Dialog` "New Workspace", "A Workspace is a project folder on your Mac."
  (`:51-54`). `Field` "Folder" `Input` (placeholder "~/code/my-project", no autocorrect/
  autocapitalize, required) with description "A path on the Mac. ~ is your home folder."
  (`:57-72`); `Field` "Name" `Input` (placeholder "The folder's name", optional) (`:73-81`). Submit
  `Button` "Create “<Name or folder>”" (ticket 261) disabled while busy or folder empty (`:85-87`). On success fields
  clear and the app navigates into the new Workspace (`:35-38`, `HomePage.tsx:104-107`).
- **States:** error: server message in a destructive `Alert` (`ErrorAlert`, `:83`,
  `components/ErrorAlert.tsx:4-11`); busy: button disabled, no spinner (`:85`); success:
  navigates. Empty: button disabled.
- **Taps from Home:** 1 (open) + type folder + (optional name) + 1 (Create) = 3 steps minimum.
- **URL/Back:** Dialog not in URL; success pushes `/w/:id`.
- **Phone vs wide:** shadcn Dialog on both (no bottom-sheet variant).

---

## C. Workspace (board)

### 10. Workspace page frame

- **Where:** `/w/:id`, `components/WorkspacePage.tsx:19-67`.
- **Sees/does:** TopBar with Workspace name as title; subtitle is the folder, or "Missing:
  <folder>" for a Missing Workspace (`WorkspacePage.tsx:31-33`); Back → Home (`:34`); action: ghost
  icon "Workspace settings" (Settings2) opens the Workspace settings Sheet (`:36-43`). Under the
  bar, the GitHub status line (entry 12). Then the board (entry 13).
- **States:** Missing: subtitle text only here. Starts a GitHub sync on open (`:28`).
- **Taps from Home:** 1.
- **URL/Back:** `/w/:id`.
- **Phone vs wide:** phone: a vertically scrolling `main` with the vertical board
  (`WorkspacePage.tsx:47-50`); mid and wide: a shadcn `ScrollArea` with a horizontal `ScrollBar`
  and the board in rows (`:51-58`).

### 11. Workspace settings Sheet (rename, Overrides, delete)

- **Where:** `components/WorkspaceSettingsSheet.tsx:32-125`; opened from `WorkspacePage.tsx:36-43`.
- **Sees/does:** App Sheet titled "Workspace settings", folder in mono as description (`:49-54`).
  - **Rename:** `Field` "Name" `Input`; saves on blur when non-empty and changed (`:56-68`).
  - **Overrides:** `FieldSet` "Launch options for this Workspace" with description "Each option
    follows the global Pipeline unless you set it here. Running Sessions keep the options they
    started with." (`:70-75`); for every Stage, a label and three `Select`s (Model, Effort,
    Advisor) in a 3-column row (`:77-89`, `components/LaunchOptionFields.tsx:52-82`). Each Select
    offers "Global (<value>)" first, then the choices; picking Global unsets the Override
    (`LaunchOptionFields.tsx:44-51,67-71`). Each change saves immediately (`:84-86`).
  - **Delete:** destructive `Button` "Delete Workspace" (Trash2) → `AlertDialog` "Delete <name>?",
    "Its Ideas go too, and their running Sessions end. The folder on your Mac is never touched.",
    Cancel / Delete; Delete calls the API then navigates Home (`:93-120`).
  - `Separator`s between the three parts (`:69,92`).
- **States:** errors for rename, Override change and delete: none (calls are `void` with no catch,
  `:62-66,84-86,110-114`). Saving/loading: none shown. Empty (no Stages): the Overrides group is
  empty. Success: no confirmation; values update from live state (`:44`).
- **Taps from Home:** 2 to open (card, gear). Rename: +type +blur. One Override: +2 (open Select,
  pick). Delete: +2 (Delete Workspace, Delete) → lands on Home.
- **URL/Back:** Sheet not in URL; delete pushes `/`.
- **Phone vs wide:** bottom Sheet on phone, right Sheet otherwise (entry 4). Number of Selects =
  3 × number of Stages, all in one scrolling Sheet.

### 12. GitHub status line

- **Where:** `components/GithubStatusLine.tsx:9-25`, `githubStatus.ts:11-29`; under the Workspace
  TopBar (`WorkspacePage.tsx:46`).
- **Sees/does:** one xs muted line with `role="status"` and an icon (`GithubStatusLine.tsx:13-22`):
  - read: CloudCheck + "Read GitHub <ago>" or "Not read from GitHub yet" (`githubStatus.ts:26-28`);
  - trouble: CloudAlert + "Couldn't read GitHub: <error>. Last read <ago>" in destructive colour
    (`githubStatus.ts:18-25`, `GithubStatusLine.tsx:18`);
  - local: HardDrive + "No GitHub repo: this Workspace's state stays on your Mac"
    (`githubStatus.ts:12-17`).
    Relative times: "just now", "N min ago", "N h ago", "N days ago" (`ago.ts:6-12`). No tap action.
- **Sync behaviour:** reads GitHub when the board opens, every 60 s while visible, and when the page
  becomes visible (`useGithubSync.ts:4-27`); failures are not reported elsewhere (`:9-11`, `:17`).
- **States:** as above; the "ago" text is computed at render (`GithubStatusLine.tsx:10`), so it
  changes only when the page re-renders. Not shown on Home or the Session page.
- **Taps from Home:** 1 (visible on the Workspace page).
- **URL/Back:** n/a. **Phone vs wide:** same line on both.

### 13. Board: Idea queue stop

- **Where:** `components/Pipeline.tsx:124-136`, `components/MetroLine.tsx:111-186` (`Stop`).
- **Sees/does:** the first stop, a pill "Idea queue" with a count `Badge` (`MetroLine.tsx:139-147`,
  `StopCount` `:95-101`), beside it the Add Idea form (entry 14) and the queued Idea chips
  (`Pipeline.tsx:133-134`). It is a drop target: dragging a chip from the Pipeline here moves it back
  to the Idea queue (`Pipeline.tsx:131`, `drag.ts:39-42`).
- **States:** empty: count 0 and the form only, no `Empty` component. Loading/error: none.
- **Taps from Home:** 1.
- **URL/Back:** not in URL.
- **Phone vs wide:** phone/panel: stacked in a column above the Flow tabs (`Pipeline.tsx:126`,
  `vertical`); mid/wide: a row with padding (`:126`), above the lines.

### 14. Add an Idea

- **Where:** `components/AddIdeaForm.tsx:8-35`; inside the Idea queue stop (`Pipeline.tsx:133`).
- **Sees/does:** an `Input` (aria "New Idea", placeholder "Drop an Idea…") and an icon submit
  `Button` "+" (aria "Add Idea"), disabled while empty (`AddIdeaForm.tsx:18-33`). Enter or tap
  submits; the field clears **before** the request (`:14-15`). Only a title; notes are added in the
  Idea sheet. The Issue is opened server-side (Idea sheet shows the Issue field, entry 21).
- **States:** error: none (the `await` has no catch, `:15`; the typed title is already cleared).
  Busy: none. Success: chip appears via live state. Missing Workspace: still allowed (no check).
- **Taps from Home:** 1 (card) + type + 1 (Add) = 3 steps.
- **URL/Back:** n/a. **Phone vs wide:** same control; on wide it sits in the row layout.

### 15. Flow lines: phone/panel tabs

- **Where:** `Pipeline.tsx:137-164`; default tab `Pipeline.tsx:52-65`, `metro.ts:119-135`.
- **Sees/does:** shadcn `Tabs` with `TabsList variant="line"`, horizontally scrollable
  (`Pipeline.tsx:139-143`). One `TabsTrigger` per board line: a Flow-colour dot (`FlowDot`), the
  Flow name, and a count `Badge` of its not-Done Ideas (`:144-153`, `:68-69`). One `TabsContent`
  per line holds its Metro line (`:155-163`). Lines are one per Flow plus "No Flow" when a Stage is
  on no Flow or an Idea at a Stage has no Flow (`metro.ts:95-117`).
- **States:** which tab opens first: the line of the Idea whose Session is beside it (panel), else
  the line of the Idea that moved last, else the first line (`Pipeline.tsx:52-61`,
  `metro.ts:123-135`); in the panel it follows the current Idea to a new Flow (`Pipeline.tsx:63-65`).
  Waiting/Bell are not shown on tabs (no attention read in `:144-153`). Empty line: just its stops.
- **Taps from Home:** 1 (+1 to switch tab).
- **URL/Back:** the chosen tab is component state only; not in URL; reset on re-mount.
- **Phone vs wide:** phone Workspace page and the wide-screen panel beside a Session use tabs;
  mid/wide Workspace page shows every line at once (entry 16).

### 16. Flow lines: mid/wide rows

- **Where:** `Pipeline.tsx:165-178`.
- **Sees/does:** every line as a `section` with an `h3` (dot + Flow name) and the Metro line running
  left to right, each horizontally scrollable (`:167-177`). Route names appear on arcs only in this
  row layout (`MetroLine.tsx:77`, labels when `axis === "row"`; arc text `:342-358`, back arcs
  prefixed "↩ ", clipped to room with a `<title>` tooltip `:289-293,356-357`).
- **States:** no per-line count badge in the heading (`:173-175`). Others as entry 15.
- **URL/Back:** n/a.

### 17. Metro line (stops, tracks, Done)

- **Where:** `components/MetroLine.tsx:36-92` (line), `:111-186` (Stop), `:296-364` (SVG
  `LineLayer`); graph from `metro.ts:28-51`, arc levels `metro.ts:58-85`.
- **Sees/does:** each Stage of the Flow as a pill stop (name, count `Badge`, `MetroLine.tsx:139-152`)
  then a "Done" stop, joined by a 3px main line in the Flow colour (Done segment uncoloured,
  `:329-331`); skip Routes as 1.5px arcs with an arrowhead, back Routes dashed (`:333-341`). Arcs bow
  left in a column, up in a row (`:254-287`). Ideas at a stop sit beside its pill. The SVG is the
  "one hand-rolled piece" (`:295`).
- **Done stop:** a shadcn `Collapsible` whose dashed pill is the trigger with a chevron; **closed by
  default**, so Done Ideas are hidden until tapped (`MetroLine.tsx:159-176`, `:84`).
- **Transfers** (Routes to a Stage on another Flow) are not drawn (`metro.ts:1-7`, `:35-39`).
- **States:** while a chip is dragged, reachable stops get a border in the line colour and accent
  background when hovered; unreachable stops dim to 40% (`MetroLine.tsx:128-157`). Empty stop:
  pill with 0. Loading/error: none.
- **Taps from Home:** 1 to see; +1 to open Done.
- **URL/Back:** Done open/closed not in URL.
- **Phone vs wide:** column (top to bottom) on phone and panel, row (left to right) on mid/wide
  (`Pipeline.tsx:102`).

### 18. Idea chip

- **Where:** `components/IdeaChip.tsx:33-123` (chip), `:162-207` (face), `:209-250` (sub-lines,
  attention icon).
- **Sees/does:** an outline small `Button` per Idea (`:85-106`): Flow-colour dot (not in the Idea
  queue or at Done, `Pipeline.tsx:81-82`), title, then, under the title, "N of M done" for Tickets
  (`IdeaChip.tsx:209-218`), "N of M children done" and "↳ <parent title>" for children (`:224-244`).
  Trailing icons: Lock when waiting on an issue (`:187-189`), CloudUpload when Not synced yet
  (`:190-192`), red TriangleAlert for an unknown `stage:` label or a Not applied change (`:193-195`),
  Waiting (MessageCircleQuestion) or Bell (BellRing) icon in the attention colour (`:197`,
  `attention.ts:5-13`, Waiting outranks Bell `attention.ts:15-24`), a filled green dot while a
  Session runs, a ring when the Idea is Done and its Session is kept (Finished) (`:198-204`).
  Screen readers get all of it as words (`:65-79`). Tap / Enter → Idea sheet (`:98`, `Pipeline.tsx:93`).
  Long-press menu suppressed (`:99`). In the panel beside a Session the current Idea has a primary
  ring and is scrolled into view (`:81-83,97,103`).
- **States:** locked: can't be dragged (`:59-63`). Dragging: the chip fades to 40% (`:104`).
  Move animation: after a Move the chip slides from its old stop to the new one with the "open"
  motion; skipped after a drag-drop and under reduced motion (`moveAnimation.ts:1-87`).
- **Taps from Home:** 2 (card, chip); +1 if on another Flow tab; +1 if at Done (collapsed).
- **URL/Back:** the opened sheet is not in URL.
- **Phone vs wide:** same chip; full width of its stop column.

### 19. Drag a chip along a line (Move by drag)

- **Where:** `components/BoardDrag.tsx:65-165`, rules `drag.ts:20-66`, sensing `dragSensing.ts`,
  Move `move.ts:105-121`.
- **Sees/does:** drag with mouse after 6px, touch after a 300ms hold (8px tolerance), or keyboard
  Space (arrows move between reachable stops, Space/Enter drop, Escape/Tab cancel)
  (`BoardDrag.tsx:85-97`, `dragSensing.ts:40-69`). A 10ms vibration on touch pick-up
  (`BoardDrag.tsx:123-125`). The chip lifts above-right of the finger, tilted, with a popover-style
  label saying what the drop does: the Route's name "→ target", "Finish", "Move to X", "Start
  <Flow>", "Start <Flow> at X" or "Back to the Idea queue" (`BoardDrag.tsx:36-47,158-162`,
  `IdeaChip.tsx:129-160`, `drag.ts:44-66`). Screen-reader announcements for each step
  (`drag.ts:110-124`, `BoardDrag.tsx:167-193`).
- **Rules:** a queued Idea can be dropped on any Stage of any line (starts that Flow); an Idea on a
  line only on its own line's stops; dropping on its current stop does nothing; Done → Finish (via
  the Stage's Route to Done if there is one); Done Ideas can be dragged back onto their line; any
  non-queued Idea can be dropped on the Idea queue (`drag.ts:26-42`). Transfers to another Flow are
  not possible by drag (`drag.ts:28`).
- **After drop:** on the Workspace page the board stays and no navigation happens even if a Session
  opened (`Pipeline.tsx:121-122`, `land` is a no-op); in the panel beside a Session the page
  switches to the Session the Move opened (`Pipeline.tsx:122`, `move.ts:126-129`). Finish with
  running Sessions asks first (entry 30).
- **States:** error: destructive `Alert` at the top of the board with the server's message
  (`BoardDrag.tsx:134-137,156`), stays until the next drop. Success: chip moves (and slides).
  Offline: none beyond the error.
- **Taps from Home:** 1 (card) + hold-and-drag = 2 steps.
- **URL/Back:** a Move is not undoable by browser Back.
- **Phone vs wide:** touch hold on phone; mouse on desktop; along a column on phone/panel, along a row
  on mid/wide.

---

## D. Idea sheet

### 20. Idea sheet frame

- **Where:** `components/IdeaSheet.tsx:72-168`; opened by tapping a chip (`Pipeline.tsx:93,183-188`),
  on the Workspace page or in the wide-screen panel beside a Session.
- **Sees/does:** App Sheet (entry 4) titled with the Idea title; description "<Stage> stage ·
  <Workspace>", "In the Idea queue · …" or "Done · …" (`IdeaSheet.tsx:111-121`). Sections in order,
  separated by `Separator`s: Routes + Stage picker + Title/Notes/Issue (entries 21-24), Tickets
  (entry 25), Add a decision (entry 26), Open a Session (entry 27), History (entry 28), Delete
  (entry 29) (`:122-165`). When the Idea has no Stage the Session section is replaced by "Move the
  Idea onto a Stage to open a Session for it." or, for Done, "The Idea is Done. Move it back onto a
  Stage to open a Session for it." (`:145-151`).
- **States:** the sheet closes by itself if the Idea disappears (deleted here or elsewhere)
  (`Pipeline.tsx:66`, `IdeaSheet.tsx:84`). Loading/error of the sheet itself: none.
- **Taps from Home:** 2.
- **URL/Back:** not in URL; browser Back leaves the Workspace page (to Home or wherever), not the
  sheet.
- **Phone vs wide:** bottom Sheet up to 92dvh on phone; right Sheet `sm:max-w-lg` otherwise.

### 21. Title, Notes, Issue fields

- **Where:** `IdeaSheet.tsx:170-291` (`IdeaFields`).
- **Sees/does:** `Field` "Title" `Input`, saved on blur when non-empty and changed (`:245-253`);
  `Field` "Notes" `Textarea` 3 rows, placeholder "Anything Claude should know", saved on blur
  (`:254-264`); `Field` "Issue" `Input`, placeholder "Opened when the Idea is added", saved on blur
  (`:265-274`). Values from another Device replace the field text (`:182-185`).
- **States under Issue (`FieldDescription`s):** "No Issue was opened: <error>" (`:275-277`); unknown
  `stage:` label text (`:278-280`, `githubStatus.ts:35-40`); "Not synced yet: GitHub gets this
  change on the next sync" (`:281`, `githubStatus.ts:46-47`); "<linkError>. It tries again on the
  next sync." (`:282-286`). Not applied: entry 22. Save errors: none (`:187-189`, `void` no catch).
  Saving indicator: none.
- **Taps from Home:** 2 + edit field + blur.
- **URL/Back:** n/a.

### 22. Not applied notice (GitHub won a conflict)

- **Where:** `IdeaSheet.tsx:288,293-326`; words `githubStatus.ts:49-76`.
- **Sees/does:** destructive `Alert` with TriangleAlert listing each change that wasn't applied:
  "Your title edit wasn't applied: the Issue's title changed on GitHub first" plus "Yours was: …"
  for title/notes; "Your Move to X wasn't applied: the Issue moved on GitHub first" or "Your Finish
  wasn't applied…" for place. Outline small `Button` "Dismiss" (`:315-322`).
- **States:** dismiss error: none (`:319`). Also flagged on the chip (entry 18).
- **Taps from Home:** 2 to see; +1 to dismiss.

### 23. Routes (Move buttons)

- **Where:** `IdeaSheet.tsx:191-225`; offers `move.ts:50-91`; labels `components/RouteLabel.tsx:4-13`,
  `place.ts:64-83`.
- **Sees/does:** a stack of full-width large `Button`s, first one primary, others outline
  (`IdeaSheet.tsx:209-224`). In the Idea queue: one "Start <Flow>" per Flow, or "Move to <first
  Stage>" when there are no Flows (`move.ts:64-82`). At a Stage: that Stage's Routes in order,
  choosing among same-named Routes the one on the Idea's Flow, including transfers to other Flows
  (`move.ts:83-90`, `place.ts:96-117`). Named Routes read "Name → Target" (target dimmed); unnamed
  ones "Move to X" / "Finish" with an ArrowRight icon (`IdeaSheet.tsx:220-221`). Done Ideas get no
  offers (`move.ts:63`).
- **Children open:** "N children are still open, so the next step can wait." above, and the first
  button becomes outline too (`IdeaSheet.tsx:196,206-208,216`, `children.ts:10-15`).
- **Locked child:** `Alert` with Lock, "Waits on #12 … and #14 …", "It can move once that closes on
  GitHub."; no Route buttons (`IdeaSheet.tsx:194-205`).
- **After tap:** if the Move opened or carried on a Session, the app navigates to that Session's page
  (`move.ts:71,102,127-129`); a Route to Done asks first when Sessions run (entry 30).
- **States:** error: none shown (`IdeaSheet.tsx:218`, `void offer.take()`). Busy: none.
- **Taps from Home:** 3 (card, chip, Route).
- **URL/Back:** landing on the Session pushes `/s/:id`; Back returns to `/w/:id` with the sheet closed.

### 24. Stage picker

- **Where:** `IdeaSheet.tsx:226-244`; targets `move.ts:20-33`; move `move.ts:131-146`.
- **Sees/does:** `Field` "Stage" with a full-width `Select`: "Idea queue", every Stage (global order,
  not per Flow), and "Done" when the Idea is at a Stage or Done (`move.ts:24-33`). Picking moves the
  Idea; Done finishes it (with the running-Sessions question, entry 30); otherwise lands on the
  Session the Move opened, if any (`move.ts:141-145`).
- **States:** disabled when locked (`IdeaSheet.tsx:230`). Error: none shown (`:231`).
- **Taps from Home:** 4 (card, chip, open Select, pick).
- **URL/Back:** as entry 23.

### 25. Tickets checklist

- **Where:** `components/TicketList.tsx:22-80`; shown when the Idea has Tickets (`IdeaSheet.tsx:124-129`).
- **Sees/does:** heading "Tickets" with "N of M done" (`TicketList.tsx:27-32`, `tickets.ts:6-15`);
  one `Item` row (`ListRow`) per Ticket in GitHub's order: CircleCheck (green) when closed with the
  title struck through, Lock with "Waits on #… …" when blocked, else CircleDashed (`:42-65`); a link
  `Button` "#123" opening the issue on GitHub in a new tab (`:66-77`). Read-only: no tick control.
- **States:** empty: section hidden. Loading/error: none.
- **Taps from Home:** 2 to see; +1 to open on GitHub (leaves the app tab).

### 26. Add a decision (child Idea)

- **Where:** `components/AddDecision.tsx:21-82`; shown when the Idea has an Issue and is not Done
  (`IdeaSheet.tsx:130-135`).
- **Sees/does:** `FieldSet` "Add a decision": `Input` "Decision" (placeholder "What needs
  deciding?"), `Select` "Runs on" over the Decide/Prototype/Research Flows, outline full-width
  `Button` "+ Add decision" (disabled while busy or empty) (`AddDecision.tsx:44-78`).
- **States:** error: destructive `Alert` under the button (`:79`); busy: disabled, no spinner;
  success: field clears, child chip appears on its line.
- **Children list:** the parent sheet shows no list of its children; only counts (chip) and the
  "still open" line (entry 23). Each child appears as its own chip with "↳ parent" (entry 18).
- **Taps from Home:** 2 + type + (optional Select 2) + 1.

### 27. Open a Session (Start Session / Type into Session / Terminal)

- **Where:** `IdeaSheet.tsx:328-407` (`OpenSession`, `LaunchSummary`); policy control
  `components/SessionPolicyField.tsx:12-49`.
- **Sees/does:** heading "<Stage>: open a Session" and, when the Idea's newest Session isn't
  stopped, an outline small `Button` "Terminal" (TerminalSquare) to its page (`IdeaSheet.tsx:360-371`).
  `Field` "Session policy" as shadcn `Tabs` Fresh / Continue (Continue disabled with no earlier
  Session) (`SessionPolicyField.tsx:26-46`), defaulting to the Stage's policy if there was a Session,
  else Fresh (`IdeaSheet.tsx:339`). Explanation: "Starts a new Claude conversation." / "Carries on in
  the running Session." / "Carries on the Idea's last conversation in a new Session." + "The <Stage>
  Prompt is typed into Claude Code's input for you to edit and send." (`:376-384`). Outline `Badge`s
  "Model: …", "Effort: …", "Advisor: …" for the effective Launch options (Stage + Overrides), hidden
  when continuing a running Session (`:385,394-407`). Primary `Button` "▶ Start Session" or "▶ Type
  into Session" (`:387-389`). Success navigates to the Session page (`:348-349`).
- **States:** error: destructive `Alert` (`:386`); busy: button disabled, no spinner (`:387`);
  Missing Workspace: button disabled with no text saying why (`:387`).
- **Taps from Home:** 3 (card, chip, Start Session); +1 to change policy. Terminal of a running
  Session: 3.
- **URL/Back:** pushes `/s/:id`.

### 28. History

- **Where:** `IdeaSheet.tsx:409-571`; labels `place.ts:56-62`, `ending.ts:1-38`.
- **Sees/does:** "History" heading and an `ItemGroup` of `ListRow`s, oldest first ("newest last")
  (`:421-426`): Move rows "From → To" or "From → To: <Route name>" / ": Not planned"
  (`place.ts:56-62`) with a full locale date-time (`IdeaSheet.tsx:464-473`); Session-open rows with a
  state `Badge` (Running / Exited / Stopped / Closed, `ending.ts:28-38`), on the newest row a
  "Waiting for you" / "Rang the bell" outline `Badge` in the attention colour and a "Finished" badge,
  then "Session at <Stage>[, carried on] · <model>" (`IdeaSheet.tsx:514-534`). Under the first row of
  a Session whose resume found no conversation: "Its conversation couldn't be found, so this is a
  new one." (`:535-537`, `ending.ts:20-22`); under the newest row of an Exited/Stopped Session: why it
  ended (exit code, signal, or "tmux or the Host went away…") (`:509-512,538`, `ending.ts:7-18`).
  Row actions (newest row only): ghost icon "Carry on" (RotateCcw) for an Exited or Stopped Session
  (`:475-489,543-545`); ghost icons "Open terminal" and "Stop Session"/"Close Session" (Square) for a
  Session that isn't stopped (`:546-567`).
- **States:** empty: section hidden (`:152-162`). Carry on error: destructive `Alert` in the row
  (`:539`); busy: Carry on disabled. Stop/Close: no confirmation, no error display (`:562`).
- **Taps from Home:** 2 (+scroll); Carry on / Stop: 3.
- **URL/Back:** Open terminal and Carry on push `/s/:id`.

### 29. Delete an Idea

- **Where:** `components/DeleteIdea.tsx:19-52`; at the bottom of the sheet (`IdeaSheet.tsx:164`).
- **Sees/does:** outline full-width `Button` in destructive text "Delete Idea" (Trash2) →
  `AlertDialog` "Delete “<title>”?", "The Idea and its History go. This can't be undone.", "Keep it"
  / destructive "Delete" (`DeleteIdea.tsx:29-50`). On success the sheet closes (entry 20).
- **States:** error: an `ErrorAlert` is rendered inside the dialog content (`:42`); the Delete action
  does not call `preventDefault` (`:45`), so the dialog closes on press (Radix default).
- **Taps from Home:** 4 (card, chip, Delete Idea, Delete) plus scrolling to the bottom.

### 30. Finish confirmation (running Sessions)

- **Where:** `components/FinishConfirmation.tsx:38-103`; wraps the board (`Pipeline.tsx:115`).
- **Sees/does:** when an Idea with running Sessions is finished (Route to Done, Stage picker Done, or
  drop on Done), an `AlertDialog` "Finish <title>?" explaining that Finish leaves the Session(s)
  running, marked Finished, and that Continue can carry on later; buttons Cancel / outline "Stop its
  Sessions" / primary "Finish" (`:80-98`). With none running it finishes at once (`:52-55`).
- **States:** error: destructive `Alert` in the dialog, which stays open until the finish lands
  (`:60-70,90`).
- **Taps from Home:** 3-4 to trigger + 1 to answer.

---

## E. Session page

### 31. Session page frame

- **Where:** `/s/:id`, `components/TerminalPage.tsx:35-217`; keyed by Session id (`App.tsx:23-27`).
- **Sees/does:** TopBar with the Idea title (or "Session" when unknown) and subtitle "<Stage> ·
  <model> · Finished" (`TerminalPage.tsx:115-123`); Back → the Idea's Workspace, or Home when the Idea
  is unknown (`:61-64`); action: the Reading/Terminal switch (entry 33). Below: notices (entries
  37-40), then the terminal area (entry 32), then the key rows on phone (entries 35, 35a).
- **Reached from:** Start Session / Type into Session (27), Terminal buttons (27, 28), a Route,
  Start Flow or Stage-picker Move that opens a Session (23, 24), Carry on (28, 38), a drop in the
  wide panel (19). Not reachable from Home or from tapping a chip directly.
- **States:** Waiting / Bell: not shown on this page's own chrome (no attention read in
  `TerminalPage.tsx`); visible only on chips in the wide-screen panel. Unknown Session id: title
  "Session", no subtitle, no panel; whether the socket then reports ended was not traced.
- **Taps from Home:** 3 (card, chip, Terminal/Start Session).
- **URL/Back:** `/s/:id`. View (Reading/Terminal) and dismissed notices are component state and
  reset on reload or on another Session (`TerminalPage.tsx:55,100`).
- **Phone vs wide:** phone/mid: the terminal alone, full height (`h-dvh`); wide: a 320px Pipeline panel
  on the left (entry 41) (`components/PipelinePanel.tsx:13-44`). Key rows only on phone
  (`TerminalPage.tsx:197`).

### 32. Terminal view

- **Where:** `TerminalPage.tsx:66-84,180-196`; `terminalConnection.ts:142-264`.
- **Sees/does:** the real Claude Code TUI through tmux in xterm.js, Monaspace Neon 13px with a
  fallback until the font loads (`terminalConnection.ts:130-157,205-216`), Primer-based ANSI palette
  (`:49-61`). Claude Code starts in its focus view, fullscreen renderer (`docs/adr/0027-…:7-9`), so
  a drag scrolls Claude Code's own view (`docs/adr/0027-…:18`). One-finger drag scrolls with
  momentum; a touch during a glide stops it; other taps focus the terminal and open the keyboard
  (`touchScroll.ts:25-33`). Mouse wheel scrolls via wheel reports (`wheelReports.ts:1-25`).
  Shift+Enter inserts a new line in Claude Code's input (`terminalConnection.ts:63-81`). The Prompt
  for a Stage arrives typed but unsent (glossary "Prompt"; ADR 0006).
- **Holder:** a visible page claims the Session's size, a hidden one releases it
  (`terminalConnection.ts:95-102,188-192,227-233`).
- **States:** loading: blank terminal until first output; no spinner. Reconnecting: entry 36.
  Exited/Stopped/ended: entries 37-39. Error opening the socket: retried (entry 36).
- **URL/Back:** n/a.

### 33. Reading view / Terminal switch

- **Where:** `TerminalPage.tsx:219-254` (`ViewSwitch`), `:53-56,180-188`.
- **Sees/does:** an outline small `ToggleGroup` in the TopBar with two icon items: BookOpen
  "Reading" and SquareTerminal "Terminal" (min 36×44px) (`:233-252`); pressing the chosen one again
  keeps it (`:239-240`). Default: Terminal (`:55`). While Reading shows, the terminal stays
  connected underneath but inert (`:181-183`) and the key rows are hidden (`:197`).
- **URL/Back:** not in URL; not kept across reload.
- **Phone vs wide:** same; on a phone with the keyboard up the TopBar (and so the switch) is hidden.

### 34. Reading view

- **Where:** `components/ReadingView.tsx:37-99`, lazy-loaded (`TerminalPage.tsx:26-29,184-188`);
  items `components/TranscriptItem.tsx:91-128`.
- **Sees/does:** the Transcript as a page over the terminal area, max-w-3xl, opening scrolled to the
  latest turn (`ReadingView.tsx:53-56,65-69`). Each turn separated by a border; the Owner's prompts as
  right-aligned muted bubbles, Claude's replies as Markdown (`TranscriptItem.tsx:93-101`); thinking,
  each tool call ("<tool> <summary>") and unrecognised entries folded into one-line `Collapsible`s
  that open to show text, command, edit before/after, JSON, and "Result"/"Failed"/"No result yet"/
  "Cut here: the result is longer." (`TranscriptItem.tsx:15-28,48-85,102-126`).
- **States:** loading: `Spinner` (`ReadingView.tsx:75-76`; Suspense fallback is nothing,
  `TerminalPage.tsx:185`). Empty: `Empty` "No messages yet" (`:77-82`). Error: `Alert` "The
  conversation didn't load — Check the connection and try again." (`:28-31`); server statuses as
  `Alert`s: "Restart this Session to read its conversation" / "The conversation can't be read" / "The
  conversation changed — Switch to the terminal and back to read it again." (`:12-26`).
  Live updates: none; it fetches once per opening (`:42-51`). Earlier pages: only the latest page is
  loaded; the API's `before` cursor (`api.ts:117-119`) is not used. Compose field (glossary, #144):
  not built.
- **Taps from Home:** 4 (card, chip, Terminal, Reading).
- **URL/Back:** not in URL.

### 35. Extra keys row (keyboard down, phone)

- **Where:** `components/TerminalKeys.tsx:95-136`; shown on phone when not Reading and the keyboard is
  down (`TerminalPage.tsx:197-208`).
- **Sees/does:** a horizontally scrollable row of secondary small `Button`s, each min 40px wide:
  Esc, Tab, ⇧Tab, ^C, ←, ↑, ↓, →, ⏎ (`TerminalKeys.tsx:21-46,113-120`); pressing keeps focus in the
  terminal (`:60-61,82`). On an iPhone, a Smart typing `Toggle` (SpellCheck icon, filled primary when
  on) at the end (entry 36a). Safe-area bottom padding (`:111`).
- **States:** n/a. **Phone vs wide:** phone only; mid and wide show no key row.

### 35a. Typing keys row (keyboard up, phone)

- **Where:** `TerminalKeys.tsx:138-176`; `TerminalPage.tsx:197-198`; keyboard detection
  `useKeyboardUp.ts:27-82`.
- **Sees/does:** while the on-screen keyboard is up, the page shrinks to the area above it, the TopBar
  is hidden, and a compact row shows Esc, Tab, ⇧⏎ (new line), ⏎, ←, ↑, ↓, → and, where the clipboard
  can be read, Paste (`TerminalKeys.tsx:48-58,163-173`). Paste reads the clipboard inside the tap;
  refusal does nothing (`:150-159`).
- **States:** clipboard unavailable: Paste hidden (`:90-93,171`). **Phone only.**

### 36a. Smart typing toggle

- **Where:** `TerminalKeys.tsx:121-133`; `smartTyping.ts:1-77`; behaviour `mirroredField.ts:1-201`.
- **Sees/does:** on an iPhone in the phone layout only (`smartTyping.ts:68-77`), a `Toggle` in the
  Extra keys row; on by default for every Session; the choice is per Session, kept in this Device's
  storage (`smartTyping.ts:4-11,48-60`). When on, typing gets iOS autocorrect, capitalisation,
  suggestions and swipe (`mirroredField.ts:35-43`).
- **States:** storage unavailable: choice doesn't survive reload (`smartTyping.ts:29-31`). Not
  visible while the keyboard is up (the toggle is only in the keyboard-down row).
- **Taps from Home:** 4 (card, chip, Terminal, toggle).
- **URL/Back:** not in URL. **Phone vs wide:** iPhone only.

### 36. Reconnecting badge

- **Where:** `TerminalPage.tsx:189-195`; `keepConnected.ts:1-136`.
- **Sees/does:** a secondary `Badge` with `Spinner` "Reconnecting…" top-left of the terminal while the
  socket is down (`role="status"`). Retries back off 0.5 s doubling to 5 s, and retry at once when the
  page becomes visible or the browser comes online (`keepConnected.ts:30-36`,
  `terminalConnection.ts:104-119`). What is typed meanwhile is kept and sent once reconnected
  (`keepConnected.ts:122-127`).
- **States:** this is the only Host-lost indicator in the app. **Phone vs wide:** same.

### 37. Conversation not found notice

- **Where:** `TerminalPage.tsx:99-100,128-143`; words `ending.ts:20-22`.
- **Sees/does:** an `Alert` "Its conversation couldn't be found, so this is a new one." with a ghost
  icon X "Dismiss" (`:129-141`). Also in History (entry 28).
- **States:** dismissal is local state, so it reappears on reload (`:100`).

### 38. Exited Session notice (Carry on / Close)

- **Where:** `TerminalPage.tsx:144-160`.
- **Sees/does:** when Claude Code has exited: `Alert` "Claude Code has exited", the exit code or
  signal sentence, "Its last words stay below until you close it.", small `Button` "Carry on"
  (RotateCcw) and outline small `Button` "Close" (stops the Session then goes back to the Workspace)
  (`:101-105,147-157`). The terminal reconnects to show the pane copy the server keeps (`:66-84`).
- **Carry on:** opens a new Session where this one stopped and navigates to it (`ending.ts:40-60`,
  `api.ts:111-116`); the new Session's page starts fresh (`App.tsx:24-27`).
- **States:** Carry on busy: disabled (`:102`); Carry on error: destructive `Alert` below
  (`:175-179`); Close error: none (`:154`). No confirmation for Close.
- **Taps from Home:** 3 to reach + 1.
- **URL/Back:** Carry on pushes the new `/s/:id`; Back returns to the old Session's page.

### 39. Stopped Session notice

- **Where:** `TerminalPage.tsx:161-168`.
- **Sees/does:** `Alert` "This Session stopped", "tmux or the Host went away, so its terminal is gone.
  Its conversation is kept." (`ending.ts:13-14`), and "Carry on" (`:166`).
- **States:** as entry 38 for Carry on.

### 40. Session ended notice

- **Where:** `TerminalPage.tsx:169-174`; set by the socket's ended close code (`:73-75`,
  `keepConnected.ts:97-100`).
- **Sees/does:** `Alert` "This Session has ended", "Open the Idea to continue its conversation." No
  button and no link to the Idea.
- **States:** shown for a Session that ended and is not Stopped (e.g. Closed). The Exited notice takes
  the place above it while `ended` is false (`:144`).

### 41. Pipeline panel beside a Session (wide)

- **Where:** `components/PipelinePanel.tsx:13-44`; `TerminalPage.tsx:212-216`.
- **Sees/does:** on wide screens, a 320px left column with a `ScrollArea` holding the Workspace's
  board in its vertical (tabs) form, marking and scrolling to the current Idea (`PipelinePanel.tsx:26-40`,
  `Pipeline.tsx:49-65`). Chips open the Idea sheet from the right; drops that open a Session switch the
  page to it (entry 19). The Idea queue and Add Idea form are included (`Pipeline.tsx:127-135`). No
  Workspace TopBar or GitHub status line in the panel.
- **States:** appears once the Session's Idea is in the state (`PipelinePanel.tsx:24,27`).
- **Phone vs wide:** wide only (≥1024px).

---

## F. Settings (global Pipeline, Appearance, Version)

### 42. Settings page frame

- **Where:** `/settings`, `components/SettingsPage.tsx:50-88`.
- **Sees/does:** TopBar "Pipeline", subtitle "Global settings", Back → Home (`:59-63`). Intro "Prompts
  can use {{title}}, {{notes}} and {{issue}} from the Idea. Changes apply to Sessions opened from now
  on." (`:65-68`). Then an ordered list of Stage cards (entry 43), the New Stage form (entry 46), the
  Appearance card (entry 47) and the Version card (entry 48), all max-w-2xl, in one scrolling page
  (`:69-84`).
- **Reached from:** Home's "Pipeline settings" gear only (`HomePage.tsx:33-40`). The Workspace page's
  gear opens Workspace settings instead (entry 11); the Session page has no Settings entry.
- **States:** loading/error: none of its own. Unsaved Stage edits when leaving: no warning.
- **Taps from Home:** 1.
- **URL/Back:** `/settings`.
- **Phone vs wide:** single column on both (max-w-2xl).

### 43. Stage card (name, Prompt, Session policy, Return Prompt, Launch options)

- **Where:** `SettingsPage.tsx:154-318`.
- **Sees/does:** a `Card` titled "<n>. <Stage>" (`:207-211`). Fields: "Name" `Input` (`:267-274`);
  "Prompt" mono `Textarea` 4 rows (`:275-280,320-348`); "Session policy" `Tabs` Fresh/Continue with
  "Continue carries on the Idea's last conversation, for Stages that build on it." (`:281-283`);
  "Return Prompt" mono `Textarea`, only when Continue, with its explanation (`:284-295`); Model /
  Effort / Advisor `Select`s in a row (`:296-300`, `LaunchOptionFields.tsx:52-82`). One explicit
  primary `Button` reading "Save" when there are edits, "Saved" (disabled) otherwise (`:301-310`).
  Flows are not shown or editable here (no Flow fields in `SettingsPage.tsx`).
- **States:** error: destructive `Alert` at the top of the card's fields (`:169-173,266`); Save
  disabled with an empty name (`:302`). Saving indicator: none. Another Device's save resets the
  card's fields (`:180-197`).
- **Taps from Home:** 1 (gear) + edit + 1 (Save) = 3 steps.

### 44. Reorder and remove Stages

- **Where:** `SettingsPage.tsx:51-56,212-262`; `order.ts:1-16`.
- **Sees/does:** in each card's header, ghost 40px icon `Button`s "Move <Stage> up" / "down"
  (disabled at the ends) and, set apart, "Remove <Stage>" (Trash2) (`:213-244`). Remove opens an
  `AlertDialog` "Remove <Stage>?", "Its Prompt, Launch options and every Workspace's Overrides for it
  go. Ideas that passed through it keep it in their History. A Stage that holds Ideas can't be
  removed.", Cancel / Remove (`:245-260`). No drag reordering.
- **States:** a refusal (e.g. Stage holds Ideas) shows on the card's error `Alert` (`:256,266`).
- **Taps from Home:** 2 (gear, arrow) to move one place; 3 to remove.

### 45. Routes editor (per Stage)

- **Where:** `components/RoutesField.tsx:29-195`; under a `FieldSeparator` in each Stage card
  (`SettingsPage.tsx:311-313`).
- **Sees/does:** `FieldSet` "Routes", "The Moves an Idea here offers first. Every Stage can still be
  picked." (`RoutesField.tsx:37-43`). Each Route row: name `Input` (placeholder = "Move to X"/"Finish"),
  saved on blur (`:97-106`); ghost 40px up/down/remove icon buttons, remove without confirmation
  (`:107-136`); a "Goes to" `Select` over every other Stage and Done, saved on change (`:138-150`,
  `:63-77`). New Route: a "New Route to…" `Select`, outline `Button` "+ Add Route" (disabled until a
  target is chosen) and an optional name `Input` (`:155-195`). Routes save as they change, separate
  from the card's Save (`SettingsPage.tsx:312`).
- **States:** errors show on the Stage card's `Alert` (`RoutesField.tsx:21-22`). Empty: just the
  New Route row.
- **Taps from Home:** 1 + 2 (open Select, pick) + 1 (Add Route) = 4.

### 46. Add a Stage

- **Where:** `SettingsPage.tsx:114-152`.
- **Sees/does:** `Field` "New Stage" `Input` (placeholder "Its name") with `Button` "+ Add Stage"
  (disabled while empty), and "It goes at the end of the Pipeline, Fresh, with Claude Code's own
  model, effort and advisor." (`:128-147`). The new Stage is on no Flow, so it appears on the board's
  "No Flow" line (`metro.ts:95-117`).
- **States:** error: destructive `Alert` (`:148`); success: field clears.
- **Taps from Home:** 1 + type + 1 = 3.

### 47. Appearance

- **Where:** `components/AppearanceCard.tsx:13-45`; `appearance.ts:1-74`.
- **Sees/does:** a `Card` section "Appearance", "On this Device only." with an outline full-width
  single-choice `ToggleGroup`: "Follow the phone" / "Light" / "Dark", items min 44px tall
  (`AppearanceCard.tsx:22-42`, labels `appearance.ts:11-15`). Applies at once; never sent to the Host
  (`appearance.ts:57-66`). Pressing the chosen item again keeps it (`AppearanceCard.tsx:16-17`).
- **States:** storage unavailable: applies but won't survive reload (`appearance.ts:62-64`).
- **Taps from Home:** 1 (gear) + scroll + 1 = 2 taps.
- **URL/Back:** not in URL.

### 48. Version and Update status

- **Where:** `SettingsPage.tsx:90-112`; words `version.ts:12-32`.
- **Sees/does:** a `Card` section "Version" with the running commit in mono "<sha> · <day> ·
  <subject>" or "Not a git checkout, so no commit to show", and the last Update in muted text: "Up to
  date, checked <ago>", "Updated from <a> to <b>, <ago>", "Update failed <ago>: <reason>[. Still
running <sha>]", or "No update has run on this Host yet" (`version.ts:12-32`). No control to run an
  Update.
- **States:** loading: nothing shown until the fetch returns (`SettingsPage.tsx:100`); error:
  destructive `Alert` (`:95,99`). Fetched once per visit (`:94-96`).
- **Taps from Home:** 1 + scroll to the bottom.

---

## G. Cross-cutting notices, badges and indicators

### 49. Error Alert (shared)

- **Where:** `components/ErrorAlert.tsx:4-11`.
- **Sees/does:** a destructive `Alert` with the server's message, or nothing. Used by: New Workspace
  (`NewWorkspaceDialog.tsx:83`), board drop (`BoardDrag.tsx:156`), Start Session
  (`IdeaSheet.tsx:386`), Carry on in History (`IdeaSheet.tsx:539`) and on the Session page
  (`TerminalPage.tsx:175-179`), Add decision (`AddDecision.tsx:79`), Delete Idea dialog
  (`DeleteIdea.tsx:42`), Finish dialog (`FinishConfirmation.tsx:90`), Stage card
  (`SettingsPage.tsx:266`), Add Stage (`SettingsPage.tsx:148`), Version (`SettingsPage.tsx:99`).
- **Not used (no error display):** Add Idea, Idea field saves, Route buttons, Stage picker, Not
  applied Dismiss, Stop/Close Session, Close on the Exited notice, Workspace rename / Overrides /
  delete (entries 11, 14, 21-24, 28, 38).
- **Toasts:** none in the app (no toast/sonner import; `docs/ux-principles.md:15` "No toasts").

### 50. Status icons, dots and badges inventory

- **Flow dot** (`components/FlowDot.tsx:6-10`, `flowColor.ts:7-10`): Flow colour; ring for No Flow.
- **Running dot / Finished ring** on chips (`IdeaChip.tsx:198-204`), `--status-live` green
  (`index.css:43,97`).
- **Attention** (Waiting / Bell) icons on chips in `--status-attention` (`IdeaChip.tsx:246-250`,
  `index.css:45,98`) and outline badge on the newest History row (`IdeaSheet.tsx:520-527`). Not on Flow
  tabs, Workspace cards, Session TopBar or the document title.
- **Lock** (waits on an issue), **CloudUpload** (Not synced yet), red **TriangleAlert** (unknown
  stage label / Not applied) on chips (`IdeaChip.tsx:187-195`).
- **Count badges** (`StopCount`, secondary, 16px) on stops and Flow tabs (`MetroLine.tsx:95-101`,
  `Pipeline.tsx:151`).
- **Missing** destructive badge on Workspace cards (`HomePage.tsx:82-84`).
- **Session state badges** in History (`IdeaSheet.tsx:517-528`).
- **Launch option badges** in Open a Session (`IdeaSheet.tsx:394-407`).
- **Reconnecting** badge on the Session page (`TerminalPage.tsx:189-195`).

### 51. Features named in the glossary/ADRs with no web UI

- **Recover** (list an Idea's conversations, save uncommitted work to `rescue/`):
  `docs/adr/0026-…:11`; no Recover control or call in `web/src` (`api.ts:40-120` has none).
- **Compose field** under the Reading view (glossary "Compose field", #144): not present in
  `ReadingView.tsx`.
- **Flow editing**: Flows are drawn and offered but not editable in Settings (entry 43).
- **Children list** in a parent's sheet: none (entry 26).

### 52. Breakpoint summary (phone / mid / wide)

- **Phone (<768):** Home 1 column; Workspace board vertical with Flow tabs in a plain scrolling
  `main`; Sheets from the bottom; Session full screen with Extra/Typing key rows, keyboard-up layout
  hiding the TopBar; Smart typing on iPhone (`hooks.ts:15-18`, `WorkspacePage.tsx:47-50`,
  `AppSheet.tsx:17`, `TerminalPage.tsx:111-114,197-208`).
- **Mid (768-1023):** Home 2 columns; Workspace board as rows in a horizontal `ScrollArea`; Sheets
  from the right; Session full screen with no key rows and no Pipeline panel (`HomePage.tsx:67`,
  `WorkspacePage.tsx:51-58`, `PipelinePanel.tsx:23-27`, `TerminalPage.tsx:197`).
- **Wide (≥1024):** as mid, plus the 320px Pipeline panel beside every Session (`hooks.ts:20-26`,
  `PipelinePanel.tsx:26-40`).

---

## Quick reference: taps from Home to complete common tasks

| Task                              | Steps from Home                                                           | Where it ends                            |
| --------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------- |
| Create a Workspace                | 1 open + type folder + 1 Create                                           | `/w/:id`                                 |
| Add an Idea                       | 1 card + type + 1 Add                                                     | board                                    |
| Open an Idea                      | 1 card + 1 chip (+1 tab, +1 Done)                                         | Idea sheet                               |
| Start a Flow for a queued Idea    | 1 card + 1 chip + 1 "Start <Flow>"                                        | `/s/:id` if a Session opened             |
| Take a Route                      | 1 card + 1 chip + 1 Route                                                 | `/s/:id` if a Session opened, else sheet |
| Move by drag                      | 1 card + hold-drag                                                        | board (no navigation)                    |
| Start a Session by hand           | 1 card + 1 chip + 1 Start Session                                         | `/s/:id`                                 |
| Go to a running Session           | 1 card + 1 chip + 1 Terminal                                              | `/s/:id`                                 |
| Read a Session                    | above + 1 Reading                                                         | Reading view                             |
| Carry on a Stopped/Exited Session | 1 card + 1 chip + 1 Carry on (History), or on the Session page 1 Carry on | new `/s/:id`                             |
| Delete an Idea                    | 1 card + 1 chip + scroll + 1 Delete Idea + 1 Delete                       | board                                    |
| Set a Workspace Override          | 1 card + 1 gear + 1 Select + 1 option                                     | sheet                                    |
| Delete a Workspace                | 1 card + 1 gear + 1 Delete Workspace + 1 Delete                           | `/`                                      |
| Edit a Stage Prompt               | 1 gear + edit + 1 Save                                                    | `/settings`                              |
| Add a Route                       | 1 gear + 1 Select + 1 target + 1 Add Route                                | `/settings`                              |
| Change Appearance                 | 1 gear + scroll + 1 option                                                | `/settings`                              |
| See Version / Update              | 1 gear + scroll                                                           | `/settings`                              |

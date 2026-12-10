# UX audit: intent first

Every feature of the web UI, judged by what it is for, not by how it is built today. For each:
the **intent** (the Owner's job from `docs/ux-principles.md`, how often, in what context, and
what a mistake costs), the **decision** that the principles (numbers in brackets) and
`docs/design-language.md` (§ sections) lead to, what is **built** (from
`docs/research/feature-inventory.md`, commit `26ce120`), and the **gap** with its ticket. An
existing component is never a reason: where the built thing happens to match, it says so; where
it differs, there is a ticket even if it works.

Token, component and wording drift found line by line is in
`docs/research/design-language-audit.md`; the tickets below cover all of it.

## Arriving and checking

**Home.** Intent: Check, many times a day, on a phone, often the first screen of a visit; missing
a stalled agent costs hours. Decision: Home answers "does anything need me?" before listing
anything (1, 17): what needs the Owner across every Workspace comes first, each one tap from its
Session or Idea, then the Workspaces with their own counts; plan usage in the TopBar (§3.2).
Built: a list of Workspace cards with queue and Pipeline counts; nothing about Waiting, Bell,
running or GitHub; Settings and "+ Workspace" in the TopBar. Gap: Home doesn't serve Check.
Ticket #177; meters #168; failed Update #176.

**Workspace card.** Intent: Check and choose where to go. Decision: what needs the Owner first,
then running Sessions, then counts (§3.8); Missing in attention words, not danger. Built: name,
folder, counts, a danger Missing badge. Gap: no attention, Missing in danger. Tickets #172,
#182.

**Page title.** Intent: Check from another tab or the phone's app switcher. Decision: `(n) Place ·
k-factory` (§3.1). Built: static. Ticket #172.

**Loading the app.** Intent: any job; the first second of every visit. Decision: a Skeleton of the
page, then the page; a failed load says the Host can't be reached and offers Retry (§3.3).
Built: a Spinner that spins forever on failure. Tickets #171, #183.

**Losing the Host.** Intent: trust what is on screen. Decision: a notice with the data's age, the
page kept usable (§3.2, 6). Built: nothing outside the terminal's Reconnecting badge. Ticket #171.

## Answering

**A Waiting or Bell Session.** Intent: Answer, many times a day, quickly, on a phone; an unseen
question idles an agent. Decision: shown on the chip and rolled up (17); from any of them, one tap
opens the Session at its question (12), in the Reading view on a phone with the question at the
top (§3.7). Built: on the chip and the newest History row only; reaching the Session takes the
chip, the sheet, then Terminal: three taps, landing in whatever view the device used last.
Tickets #172 (roll-up), #178 (one tap to the question).

**The Session page.** Intent: Answer and Review, often; Intervene now and then. Decision: one
notice at a time (18); context meter in the TopBar (§3.2); Stop, Carry on and the way back to the
Idea always in reach (7); the view in the URL (11). Built: up to four notices stacked; no meter;
"Open the Idea to continue" with no link; the view in device memory only. Tickets #174, #167,
#173, #184.

**Reading view.** Intent: Review on a phone, which the terminal is poor at. Decision: follows the
conversation live; loads earlier turns on request; a Skeleton while loading; a failure offers
Retry (§3.3). Built: loads once, no earlier turns, "Check the connection and try again" with no
Retry. Tickets #143, #183, #184.

**Terminal view and key rows.** Intent: Answer anything the Reading view can't, by touch.
Decision: the key rows follow the pointer, not the width: any touch device gets them (§1.3).
Built: phone widths only, so a tablet has no Esc or arrows. Ticket #175.

**Compose.** Intent: Answer from the Reading view without switching to the terminal. Decision:
as spec #140. Built: not yet. Ticket #144.

## Reviewing

**The Idea sheet.** Intent: Review (what did the agent do, is it good) and Steer, several times a
day; editing the title is rare. Decision: ordered by job: what the Idea's Session is doing or
last said, with its branch and PR (3, §3.7), then its next Moves, then its Tickets and Child
Ideas, then the fields, History and Delete (4, 13). In the URL (11); a bottom Drawer on a phone
(§2.1). Built: fields and Routes first, then Tickets, decisions, Session, History, Delete; no
latest reply, no Child Ideas list; not in the URL, so Back leaves the board. Tickets #179,
#173.

**History.** Intent: Review and Intervene. Decision: History reads as a story, so it stays oldest
first, while the latest Session's state and actions lead the sheet (§3.7). Times relative within a day (§4). Built: oldest first, absolute times,
row-icon actions at 32 px. Tickets #179, #184, #175.

**Tickets.** Intent: Review progress. Decision: done in the Done colour, not the running green
(§1.1); links at target size. Built: green done, 16 px links. Tickets #182, #175.

**Child Ideas.** Intent: Review a Wayfinder's decisions. Decision: listed in the parent's sheet,
each one tap to its own (10). Built: can be added but not seen from the parent. Ticket #179.

## Steering and capturing

**Drag a chip.** Intent: Steer, daily, often several Ideas in a row. Decision: as §3.6: the drop
says what it will do; a Move that opens a Session takes the Owner to it, because sending its
Prompt is their next step (2). Built: the drag grammar matches; a drop that opens a Session on
the Workspace page stays on the board, while the same drop beside a Session navigates. Ticket
#180.

**Routes and the Stage picker.** Intent: the visible tap for every drag (20). Decision: Routes as
buttons for the usual next Moves, the Stage picker for any other (§2.3); failures say why (6).
Built: matches, except failures are silent. Ticket #170.

**Flow tabs.** Intent: Check and Steer within one Flow. Decision: Tabs, in the URL, with what
needs the Owner as a count (§2.3, 17). Built: tab in component state, counts of Ideas only.
Tickets #173, #172.

**Add an Idea.** Intent: Capture, daily, fast, before the thought is lost. Decision: in reach
under the queue (19); the title clears only once the Idea exists; a draft survives a reload
(8, 15). Built: clears before saving and loses it on failure; no draft. Tickets #170, #175,
#185.

**The Idea queue and Done.** Intent: Steer and Check. Decision: says a card can be held and
dragged (20); Done folds and the device remembers (§3.9). Built: no hint; Done always starts
folded. Tickets #176, #185.

## Intervening

**Stop, Close and Carry on.** Intent: Intervene, now and then, under stress; a mistake can lose
work. Decision: on the Session page and the sheet's Session row, at target size, failures shown
(7, 19). Built: present, 32 px, Stop and Close fail silently. Tickets #170, #175.

**Not applied.** Intent: know an edit of the Owner's lost to GitHub. Decision: attention, not
danger, since nothing failed (§1.1); dismiss failures shown. Built: danger. Tickets #182,
#170.

**Recover.** Intent: rescue work when things are badly broken; rare, very high cost. Decision:
as spec #147. Built: not yet. Tickets #152, #153.

**Delete an Idea or a Workspace.** Intent: rare; can't be undone. Decision: AlertDialog per §3.4,
the opening button outline with danger text, the confirm destructive and named for its act.
Built: the two differ in every part (button style, confirm colour, title quotes, Cancel words),
and both lose their errors. Tickets #183, #170.

## Configuring

**Settings.** Intent: Configure, rarely, mostly at a desk, long Prompts. Decision: named
Settings, opened from Home (§3.1); Stages as a list, each opening its editor in a sheet with an
address (13, 11); edits save on their own, like everywhere else (§3.5); a Session policy chosen
from a RadioGroup with its explanation (§2.3); sections grouped by space, not Cards (25). Built:
"Pipeline settings" icon opening a page titled Pipeline; every Stage expanded as a Card with an
explicit Save while Routes save on change; Session policy as Tabs. Ticket #181.

**Workspace settings.** Intent: Configure a Workspace, rarely. Decision: its own icon, distinct
from Settings (§1.7); saves on its own with failures shown. Built: the same icon as Settings;
silent failures. Tickets #183, #170.

**Appearance.** Intent: set once per device. Decision: a ToggleGroup (§2.3). Built: matches.

**Version and Update.** Intent: know the app is current, and see a failed Update. Decision: in
Settings, and a failed Update as a notice on Home (§3.2). Built: Settings only. Ticket #176.

## Across the app

**Navigation and Back.** Intent: never get lost, and undo a step with the phone's Back (11, 16).
Decision: the address scheme and Up rule in §3.1. Built: four addresses; sheets, tabs and views
off the URL; Up pushes new history. Ticket #173.

**Touch targets.** Intent: hit what is meant, one-handed (19). Decision: sizes by pointer (§1.4).
Built: 44 px only on the Appearance choice; chips 32 px; closes and Ticket links 16 px. Ticket
#175.

**Silent failures.** Intent: never wonder whether something happened (6, 8). Built: about ten
actions drop their errors. Ticket #170.

**Colour, type, shape and motion.** Intent: one calm identity where colour means one thing (24,
26). Built: danger used for warnings, green for two things, focus colour for selection, 10 px
text, two code-block styles, a Select outside the motion tokens. Ticket #182.

**Component choice and anatomy.** Intent: the same job looks and works the same (25). Built:
seven error placements, three Alert anatomies, two dismiss styles, two disclosure chevrons, mixed
section headings, Tabs and ToggleGroup for the same kind of choice, busy buttons with no
Spinner, no Skeletons. Ticket #183.

**Words.** Intent: one name per thing, calm and plain (10, 28). Built: "restart", "terminal",
"ended", "Mac", "Pipeline settings", dead-end advice. Ticket #184.

**Keyboard on a wide screen.** Intent: fast for the expert at a desk (23). Built: Tab order and
Space to drag only. Ticket #186.

**Meters.** Intent: Check whether a Session or the plan is running out, wherever the work is.
Decision and thresholds: §3.2 and spec #165. Tickets #166, #167, #168.

## Taps for the frequent jobs

| Job                           | Today                            | After the tickets                        |
| ----------------------------- | -------------------------------- | ---------------------------------------- |
| Check: does anything need me? | Open each Workspace, scan chips  | 0: Home and the page title               |
| Answer a Waiting Session      | Card, chip, Terminal: 3          | 1 from Home's list or the chip           |
| Review what an agent did      | Card, chip, Terminal, Reading: 4 | Card, chip: 2, latest reply in the sheet |
| Steer by drag                 | Card, drag                       | Same                                     |
| Capture an Idea               | Card, type, Add                  | Same, kept on failure                    |

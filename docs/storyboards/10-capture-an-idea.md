# 10. Capture an Idea before it is forgotten

The Owner has a thought ("the export should stream", "a share sheet would help") and wants it in
a Workspace's Idea queue before the next interruption takes it. One line now, notes later. ADR
0048 sets out the parts; the design language (`docs/design-language.md`) and the UX philosophy
(`docs/ux-principles.md`) are the rules each part answers to.

**Status:** as designed (gaps open). As built was walked on a 390 px phone in light and dark on 13
Dec 2026, at origin/main `8806dc9`, from seeded data.

## The Intent

| Field             | Answer                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Capture                                                                                                                                                                                                                   |
| Trigger           | A thought about a Workspace's product that isn't worth acting on now and mustn't be lost                                                                                                                                  |
| Outcome           | The Idea's chip sits in the Workspace's Idea queue, in view, titled with the words just typed, and the field is empty and ready for the next one                                                                          |
| Frequency         | Daily, often several in a row                                                                                                                                                                                             |
| Context           | Phone, one hand, a spare moment between other things, sometimes walking; less often at a desk while reading a Session                                                                                                     |
| Cost of a mistake | Medium: a thought lost to a failed add is gone for good, so the text must survive a failure, a reload and a lost Host (principle 8). A typo or the wrong Workspace undoes: the title edits inline, Delete Idea removes it |
| Lands on          | Home, where k-factory opens. The budget is also counted from a Workspace's board, where the Owner often already is                                                                                                        |

Capturing from a place other than a board (Home, a Session's page, outside the app) is Intent
20's, a future Storyboard ([20-capture-from-anywhere.md](20-capture-from-anywhere.md)). This one
is the way through that exists: on the Workspace's board.

## The steps

### Step 1: pick the Workspace on Home

| Part                | As built                                                                                                                                                  | As designed                                                                                                                                                                                                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Place and address   | Home, `/`                                                                                                                                                 | Same                                                                                                                                                                                                                                                                                                                                 |
| First screen        | TopBar (k-factory, Workspaces, Settings icon, a filled `+ Workspace`), Home's wash, then a Card per Workspace: name, folder, counts, its Pipeline picture | Home as Storyboard 1 designs it (ticket 285): Needs you (or one calm line, `Nothing needs you.`), then the Workspace cards, each leading with what needs the Owner, New Workspace under the cards (ticket 260)                                                                                                                       |
| Primary action      | The filled `+ Workspace` in the TopBar, which isn't this Intent's: the card the Owner taps looks secondary beside it                                      | Open a Workspace: the card itself, the whole card the target (ticket 260). The Owner taps the Workspace the thought belongs to. Home's one default Button, when it has one, is the top Needs-you row's action (Storyboard 1), which isn't this Intent's; no other control on Home is filled, so the cards are the loudest thing left |
| Actions beside it   | Settings (icon Button, ghost); New Workspace (Button, default)                                                                                            | Settings (icon Button, ghost, §1.7); New Workspace (outline Button under the cards, ticket 260). Workspaces: "Going into one of many things, can grow": Cards on Home (§2.4)                                                                                                                                                         |
| Way back            | None: Home is the top                                                                                                                                     | Same                                                                                                                                                                                                                                                                                                                                 |
| Decoration          | Home's wash; each card lifts under a mouse and presses under a finger (`decor-lift`, `decor-press`); its Pipeline picture                                 | Same                                                                                                                                                                                                                                                                                                                                 |
| Elevation and shade | Cards wear the Card's own border and Tailwind shadow                                                                                                      | Cards at `shadow-resting`, lifting to `shadow-raised` under a mouse by a pre-drawn layer's opacity (§1.5); the page `background` under Home's wash; no shade. Home's own surface is Storyboard 1's                                                                                                                                   |

### Step 2: type the title and add it

| Part                | As built                                                                                                                                                                                                                                                                                                                                                                                               | As designed                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The Workspace's board, `/w/:id`                                                                                                                                                                                                                                                                                                                                                                        | Same                                                                                                                                                                                                                                                                                                                                                                                                                   |
| First screen        | TopBar (Up, the Workspace's name and folder, Workspace settings), the GitHub status line, then the Idea queue as one full-width well: its pill (`Idea queue 3`) on top, the newest five chips at full width, a ghost `Show all N` once there are more, and the `Drop an Idea…` field with an icon-only `+` under the chips; then the Flow tabs, on the first screen whatever the queue's length (#259) | TopBar and GitHub status line as built. The Idea queue is one full-width block (ticket 259): its heading row (`Idea queue`, count), the newest five chips at full width, a ghost `Show all 16` that opens the rest in place, and under the chips, inside the block, the add form: the field (`Drop an Idea…`, labelled `New Idea`) and `Add Idea`. Then the Flow tabs, on the first screen whatever the queue's length |
| Primary action      | Add Idea: an icon-only `+` (Button, default, size icon) beside the field at the foot of the queue's chips, disabled until there is text; Enter also adds (#259)                                                                                                                                                                                                                                        | Add Idea: Button, default, with `Plus` (§1.7 allows Add's icon alone; it carries the accessible name `Add Idea`), beside the field at the foot of the queue's chips, in the thumb's reach (principle 19, §3.8 "A create action sits under its list"). Off until there is text; Enter adds too. The board's one default Button                                                                                          |
| Actions beside it   | `Show all N` (Button, ghost, opening a Collapsible the Device remembers per Workspace; `Show fewer` folds it, #259). Each chip opens its Idea's sheet (Item); the Flow tabs (Tabs)                                                                                                                                                                                                                     | `Show all N` (Button, ghost, opening a Collapsible the Device remembers, §2.3, §3.9). Chips open their sheets ("Going into one of many things": chips as Items). Nothing else: notes and a Flow come later, on the Idea's sheet (Storyboard 7)                                                                                                                                                                         |
| Way back            | Up to Home. The field's text is the Workspace's draft on this Device (§3.9), so leaving keeps it                                                                                                                                                                                                                                                                                                       | Same                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Decoration          | The TopBar's hairline; on the first draw a Metro line draws in                                                                                                                                                                                                                                                                                                                                         | Same, and nothing on the add form: a field and a Button carry no decoration                                                                                                                                                                                                                                                                                                                                            |
| Elevation and shade | The queue is a `shade-inset` well, radius 10 px, its chips at `shadow-resting` with their borders; the field keeps its border (#259)                                                                                                                                                                                                                                                                   | The Idea queue block is a well, `shade-inset`, radius 10 px: where Ideas wait before a Flow. Its chips rest on it at `shadow-resting` and keep their borders (§1.5, Edges). The field keeps its border at 3:1 and takes no shadow. The heading row is the well's own ground, no band                                                                                                                                   |

Each action is checked by ADR 0047's questions:

- **Add Idea.** Action: acting, the one thing the step is for. Set: one action. Row: "Doing what
  the view is for: Button, default, in the first screen on a phone". Primary: it, and nothing
  else on the board is default. With the queue at three times its size, the fold keeps five chips
  shown, so the form stays in the first screen. No empty step: no Dialog, no Workspace picker
  (the board is the Workspace).
- **Show all.** Action: looking. Set: one. Row: Collapsible, "A section the Owner folds away and
  the device remembers" (§2.3). It is ghost, so it never reads as the primary.

## The moves

| From step | To step   | The Owner's action                   | §1.6 rule                                                                                                                                                                                                                                                                                | Shared element (the thread)                                                                         | As built, if it differs |
| --------- | --------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------- |
| 1         | 2         | Taps the Workspace's card            | Rule 5: a page change, Forward; the pages slide 3rem and fade through                                                                                                                                                                                                                    | The TopBar stays put while its words cross-fade to the Workspace's name, as Storyboard 1 designs it | Same                    |
| 2         | (outcome) | Taps the field, types, taps Add Idea | Rule 4: lists glide. The new chip fades in at the end of the shown chips, just above the field, and the fold keeps five, so the oldest shown one folds away by fade while the rest slide up by transform; the form stays where the thumb is. Under reduced motion, a cross-fade (rule 8) | The words typed become the chip's title, in the same place the eye already is                       | Same (#259)             |

**One thread:** the Workspace's name (card, then TopBar title) carries the place; the Owner's own
words carry the Idea, from the field to the chip right above it. **The outcome lands:** the chip
is in view where the thumb is, with no Flow dot yet (it is on no Flow), the
count in the queue's heading goes up by one, and the field is empty and still focused for the next
thought. Nothing else animates: no glow, since a new Idea is not a moment that means something to
mark (§1.5, Glow), and no notice, since an action that worked shows as its result (§3.2).

## The budget

| Counted from        | As built                                       | As designed |
| ------------------- | ---------------------------------------------- | ----------- |
| Home                | 3 taps (card, field, `+`)                      | 3 taps      |
| The Workspace board | 2 taps (field, `+`), the field under the chips | 2 taps      |

Typing isn't counted; Enter on the keyboard counts as the add. The number stays the same: the
gain is where the thumb is and that the Flows stay in view. Capture from Home in fewer taps is
Intent 20's.

## The branches

| State       | What the Owner sees, and the way on                                                                                                                                                                                                                                                                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | A new Workspace's queue block shows its picture, an empty line waiting for a chip, with `No Ideas yet` and `Drop an Idea in the queue to start its Flow.` (§3.12), right above the add form, where the first chip will land; the first chip takes the picture's place with a fade (`decor-leave`).                                                                |
| Loading     | The board's Skeleton after 1 s (§3.3); the add form is drawn from the first frame, since it needs nothing loaded, and its draft is there                                                                                                                                                                                                                          |
| Failed      | A failed add shows a Callout at the field (§3.10) saying what happened; the text stays in the field and in the Device's draft (tickets 170, 185). Retrying is tapping Add Idea again                                                                                                                                                                              |
| Offline     | The Host lost: its notice slides in under the TopBar (ADR 0040). The field stays live and keeps what is typed on this Device; Add Idea is off and says "Waits for the Host" in its own box (ADR 0041). Once the Host answers, the Owner taps Add Idea: an add isn't held and sent by itself, since it creates. The form sits under the chips, clear of the notice |
| Waiting     | A Waiting Session elsewhere shows on its chip and its Flow tab (Storyboard 3); capturing is not interrupted and adds no notice                                                                                                                                                                                                                                    |
| Wide screen | From 1024 px the queue block spans the board's width above the Metro lines, its chips in rows and the field at least 20rem wide, so its words show whole. As built, the queue sits in the board's first column and the field shrinks to its icon's neighbour, cutting `Drop an Idea…` to `Drop an Idea`                                                           |

**Notes now, if the Owner wants them:** tapping the new chip opens its sheet (Storyboard 7's
first step), where Notes saves on its own (§3.5). That is a second Intent's way through, not a
step of this one, and costs nothing here.

## Gaps

| Step | As built                                                                            | As designed                                                               | Ticket |
| ---- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------ |
| 1    | Home's one filled control is `+ Workspace`                                          | Opening a Workspace is Home's loud control; New Workspace under the cards | #260   |
| 1    | Cards wear Tailwind's shadow                                                        | Cards at `shadow-resting`, `shadow-raised` under a mouse                  | #283   |
| 2    | The Add button is the icon alone, 44 px only on a coarse pointer in the queue's row | Add Idea at the target size beside a full-width field                     | #175   |
| Wide | The field is squeezed into the board's first column and cuts its words              | The queue spans the board; the field at least 20rem                       | #361   |

## The walk

`e2e/storyboard-10-capture-an-idea.spec.ts` (#291) walks the steps as built on a phone, light and
dark: Home, whose one default is `+ Workspace` (#260), the card `alpha`, the field `New Idea`, the
thought typed (no tap), `Add Idea`, and the chip by its title in the Idea queue. 3 taps from Home,
each move held to §1.6. It saves a picture of each step, light and dark, in the test output
folder, never the repo. The gap tickets move it to the steps as designed as they build them.

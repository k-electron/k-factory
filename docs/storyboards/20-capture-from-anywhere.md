# 20. Capture an Idea from anywhere

An Idea comes to the Owner while they are on Home, or watching a Session, or away from k-factory
altogether. Today it can be added only from a Workspace's board (Storyboard 10), so the Owner
first walks there and loses their place. This Storyboard draws the way to capture an Idea from
wherever the Owner is, in the same few taps, without leaving what they were looking at. ADR 0048
sets out the parts; the design language (`docs/design-language.md`) and the UX philosophy
(`docs/ux-principles.md`) are the rules each part answers to.

**Status:** as designed (gaps open). From Home and from the bookmark it is built and walked: the
TopBar's Add Idea, the Dialog and the added chips (#432), and `/capture` opening the Dialog over
Home (#433); the Session page's More (#434) is to come. #369's grill
(`docs/grills/2026-12-13-capture-from-anywhere.md`) settled what this left open: `/capture` is the
Dialog's address over Home, the Select's likely Workspace, Home's TopBar Add going to Add Idea
rather than New Workspace, and More arriving on the Session page with Add Idea… as its first row.

## The Intent

| Field             | Answer                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Capture                                                                                                                               |
| Trigger           | An Idea comes to mind while the Owner is anywhere but a Workspace's board: on Home, on a Session page, or in another app on the phone |
| Outcome           | The Idea is in the right Workspace's Idea queue, and the Owner is still where they were                                               |
| Frequency         | Often: several times a day, in passing                                                                                                |
| Context           | Phone, one hand, mid-way through something else; the thought is half-formed and fades in seconds                                      |
| Cost of a mistake | Low: an Idea added to the wrong Workspace is deleted and added again, and its title edits in its sheet (principle 9)                  |
| Lands on          | Wherever the Owner was: Home, or the Session page                                                                                     |

## The steps

Each step is drawn as designed; from Home it is built as drawn (#432), with `+ Workspace` still in
Home's TopBar before Settings until #260 moves it under the cards.

### Step 1: open the capture

| Part                | As designed                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Home, `/`, or the Session page, `/s/:id`. The address `/capture` opens the capture over Home, for a bookmark or a home-screen shortcut                                                                                                                                                                                                                                                                                             |
| First screen        | On Home with a Workspace: the TopBar with an **Add Idea** icon Button (`Plus`, an icon alone, §1.7) at its trailing edge, after Settings; New Workspace is an outline Button under the Workspace cards (ticket 260, §3.8; the grill, question 4). On the Session page: the TopBar as Storyboard 2 designs it, with **Add Idea…** as the first row of its More menu (More arrives with this Intent; ticket 263 adds its other rows) |
| Primary action      | **Add Idea** (Button, ghost, icon, `aria-label="Add Idea"`) on Home; the **Add Idea…** row (DropdownMenuItem, `Plus`) in More on the Session page, since Send stays that page's one primary                                                                                                                                                                                                                                        |
| Actions beside it   | Everything already on the page; nothing moves for it                                                                                                                                                                                                                                                                                                                                                                               |
| Way back            | Nothing to go back from yet                                                                                                                                                                                                                                                                                                                                                                                                        |
| Decoration          | The icon Button's press (`decor-press`)                                                                                                                                                                                                                                                                                                                                                                                            |
| Elevation and shade | The TopBar as it is; the More menu at `shadow-floating`, `shade-raised` in dark                                                                                                                                                                                                                                                                                                                                                    |

ADR 0047's check: a create action with no list under it on this page, so an icon Button in the
TopBar ("A create action sits under its list" holds on the board, where the list is; here there is
none). It is not Home's default Button: that is the top Needs-you row's action, or none when nothing
needs the Owner (Storyboard 1), since checking comes before capturing, and an icon in the TopBar
is one tap from anywhere on Home. It sits at the top, out of the thumb's easiest reach (principle 19),
because the lower and middle of Home belong to what needs the Owner and the Workspace cards, which
are more frequent still (principle 1); the Dialog it opens puts the field and Add Idea in the
thumb's reach above the keyboard. On the Session page it is a menu row, a rare action beside
the page's own (decision guide: "Doing other things to one thing", three or more: More, a
DropdownMenu).

### Step 2: type the Idea, pick its Workspace, add it

| Part                | As designed                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Place and address   | A Dialog over the page the Owner was on; the address doesn't change (it is no page)                                                                                                                                                                                                                                                                                                                                |
| First screen        | The Dialog's title `Add an Idea`; the **New Idea** Input (`Drop an Idea…`), focused, so the phone's keyboard is up; under it the **Workspace** Select, on the Workspace of the Session page, or on Home the Workspace this Device last added an Idea to (from here or a board), else the first Workspace card on Home; **Add Idea** (Button, default, `Plus`). All of it sits above the keyboard on a 390 px phone |
| Primary action      | **Add Idea** (Button, default), or Enter on the keyboard: the Idea goes to the foot of the picked Workspace's Idea queue                                                                                                                                                                                                                                                                                           |
| Actions beside it   | **Workspace** (Select of the Workspaces, on the likely one: decision guide "Doing one thing to one of several objects", four or more or can grow; past about ten a Combobox, once the repo has one, the grill's question 8). Switching it takes the typed words along to the picked Workspace's draft, after any draft it had; with the field empty it shows the picked Workspace's draft                          |
| Way back            | Close (×) in the Dialog's corner, Escape, a tap outside, or Back: the Dialog closes and the page is as it was. A half-typed Idea stays as that Workspace's draft (as the board's field keeps one), so nothing typed is lost                                                                                                                                                                                        |
| Decoration          | None in the Dialog, a working surface (§3.12)                                                                                                                                                                                                                                                                                                                                                                      |
| Elevation and shade | The Dialog at `shadow-overlay`, `shade-raised` in dark, over a dimmed page                                                                                                                                                                                                                                                                                                                                         |

ADR 0047's check: "Creating something small", one to three fields with no list under them here:
a Dialog. Its one action is the default Button; the Workspace is a Select that opens on the likely
one, so the common case asks nothing more. No empty step, since the Select is already set.

### Step 3: added, and ready for the next

| Part                | As designed                                                                                                                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The same Dialog                                                                                                                                                                                                                                                                       |
| First screen        | The field cleared and still focused; under the Workspace Select, `Added to alpha's Idea queue` (a status, read out) and the Idea's chip, as it is on the board (`shadow-resting`), its Workspace's name beside it; each further Idea added joins the list, newest first, five at most |
| Primary action      | **Add Idea** again, for the next thought                                                                                                                                                                                                                                              |
| Actions beside it   | A tap on an added chip opens its Idea's sheet over its Workspace's board (`/w/:id/i/:idea`) in the Dialog's place in history, for the Owner who wants to say more; **Done** (Button, outline) closes the Dialog                                                                       |
| Way back            | Done, Close, Escape or Back: the Owner is on the page they started from, unchanged                                                                                                                                                                                                    |
| Decoration          | The new chip fades in at the top of the list, as a chip lands on the board (Storyboard 10): no glow, since a new Idea is no moment to mark (§1.5, Glow)                                                                                                                               |
| Elevation and shade | As step 2                                                                                                                                                                                                                                                                             |

### Outside k-factory

k-factory is a web app on the Owner's phone. A web app can't add itself to the phone's share
sheet or long-press menu reliably today, so there is no capture from another app's text. The way
in from outside is the address `/capture`, kept as a bookmark or added to the home screen: it opens
Home with the capture's Dialog up, `/` in the address's place and the Dialog a step over it, so
Done, Close or Back leaves the Owner on Home at `/`. With no Workspace yet it opens Home's first
run, with no Dialog.

## The moves

| From step | To step | The Owner's action             | §1.6 rule                                                                                                                                                  | Shared element (the thread)                                                                  |
| --------- | ------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1         | 2       | Taps Add Idea, or the menu row | The Dialog rises at `open` over the dimmed page; it is no page change, so the page underneath stays put (rule 5). Under reduced motion, a fade (rule 8)    | The page underneath, unmoved; the Add Idea Button's `Plus` reappears on the Dialog's primary |
| 2         | 3       | Taps Add Idea, or Enter        | The chip fades in at the top of the list under the field, what is below it gliding down (rule 4: a list's move is a FLIP glide); the field clears in place | The typed words, which become the chip's title                                               |
| 3         | page    | Taps Done                      | The Dialog leaves at `close`                                                                                                                               | The page underneath, as it was                                                               |

**One thread:** the typed words, from the field to the chip under it. **The outcome lands:** the
chip with its Workspace named over it, while the page the Owner came from waits,
unchanged, under the Dialog.

## The budget

| Counted from     | As designed                                                              | Against Storyboard 10                      |
| ---------------- | ------------------------------------------------------------------------ | ------------------------------------------ |
| Home             | 2 taps (Add Idea, Add Idea), typing not counted; Enter counts as the add | 3 (the Workspace card, then the board's 2) |
| The Session page | 3 taps (More, Add Idea…, Add Idea)                                       | Up to the board and back: 5 or more        |
| Outside the app  | Opening the bookmark, then 1 tap (Add Idea)                              | Not possible                               |

## The branches

| State       | What the Owner sees, and the way on                                                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | No Workspace yet: the Add Idea Button isn't on Home, and `/capture` opens Home without the Dialog; Home's own empty state leads to New Workspace (Storyboard 14)                                                                                         |
| Loading     | Adding takes a moment: Add Idea shows its Spinner and stays where it is; the field keeps the words until the add lands                                                                                                                                   |
| Failed      | The add fails: a Callout under the field says why (§3.10), the words stay in the field and Add Idea tries again                                                                                                                                          |
| Offline     | The Host lost: the Dialog still opens and keeps the words as a draft; Add Idea is off, saying "Waits for the Host" (ADR 0041). Once the Host answers, the Owner taps Add Idea: an add isn't held and sent by itself, since it creates (as Storyboard 10) |
| Waiting     | A Session Waiting while the Dialog is up: the Dialog doesn't hide it; once it closes, the Waiting mark shows where it was (Storyboards 1 and 3)                                                                                                          |
| Wide screen | The Dialog centred at a phone's width, not stretched; a key opens it from anywhere, one more in ticket 186's list of keys                                                                                                                                |

## Gaps

| Step | As built                                                            | As designed                                                                   | Ticket     |
| ---- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------- |
| 1    | No Add Idea in the Session page's More                              | Add Idea… in the Session page's More                                          | #434       |
| 1    | Home's TopBar holds a filled `+ Workspace`, Home's one default      | New Workspace under the cards; Home's TopBar with Settings and Add Idea alone | #260       |

## The walk

`e2e/storyboard-20-capture-from-anywhere.spec.ts`, one walk per way in. From Home: 2 taps, at the
budget; its first step's default is still `+ Workspace` (gap 260). From the bookmark: 1 tap, at the
budget, landing at `/` with the Dialog over Home.

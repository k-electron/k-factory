# Intervene

Close a Session, redirect it, Carry on or rescue its work. You do it now and then, and work can
be lost, so each step says what it keeps. The words in bold are defined in the
[glossary](../../GLOSSARY.md).

## Stop or close a Session

<p>
  <img alt="A Session's page on a phone with its More menu open: Add Idea, Recover and Close Session, which is in the spotlight" src="../screenshots/session-menu-phone-light.png" width="250">
  <img alt="A Session's page on a desktop with its More menu open: Add Idea, Recover and Close Session, which is in the spotlight" src="../screenshots/session-menu-desktop-light.png" width="500">
</p>

- **From the Idea's sheet:** its latest Session's row, at the top, has a square button:
  **Close Session**, running or not. It ends it on purpose, and it reads **Closed**.
- **From the Session's page,** running or not: tap **⋯** (More) at the top right, then
  **Close Session** at the menu's foot. It asks nothing, since Carry on undoes it. Once Claude
  Code has exited or the Session has stopped, its notice offers **Close Session** too. Either
  lands on the Idea's sheet in the Session's place, so the phone's Back then goes to the board,
  never to the closed Session. While it closes, **⋯** turns into a spinner. If it fails, it says why at the button and the page stays; while
  the Host can't be reached it is off and says it waits for the Host.
- A **Closed** Session doesn't come back by itself. Its row on the Idea's sheet offers
  **Carry on**, which opens a new Session in the same conversation with the Prompt typed in and
  unsent; moving the Idea to a **Continue** Stage, or opening a Session there, does too.

To redirect a running Session rather than end it, type to it: see [Answer](answer.md).

## Carry on a Stopped or Exited Session

<p>
  <img alt="A Session's page on a phone saying This Session stopped, with Carry on in the spotlight beside Close Session" src="../screenshots/carry-on-phone-light.png" width="250">
  <img alt="A Session's page on a desktop saying This Session stopped, with Carry on in the spotlight beside Close Session" src="../screenshots/carry-on-desktop-light.png" width="500">
</p>

A Session is **Exited** when Claude Code ended by itself, and **Stopped** when tmux or the Host
went away, after a restart for one.

You can carry one on without leaving Home: its row under **Needs you** says which, and its
**Carry on…** opens a small dialog with why, **Carry on** and **Open Session** to look first
(see [Check](check.md#see-every-workspace-at-a-glance)). From its page:

1. Its page and its row at the top of the Idea's sheet say which, and why: an exit code, or that tmux or the Host went
   away and its conversation is kept. The page shows one notice at a time, the most urgent first: the
   Session's end, then a lost conversation, then Waiting's. The next shows once you deal with
   the one before. A notice lies over the top of the Session as it arrives, so nothing on the
   page moves and the terminal keeps its size.
2. Tap **Carry on**, the page's one highlighted button: **Send** under the Chat view steps
   back while Claude Code isn't running, since there is nothing to send to. A new Session opens at the same Stage, with the same Launch options, in
   the conversation it was in, with `Carry on where you stopped. Check the working tree first.`
   typed in and not sent.
3. Read it, edit it if you like, and send it. The old Session is **Closed**, so it carries on
   once
   ([ADR 0026](../adr/0026-sessions-are-not-switched-in-place-and-a-stopped-one-carries-on.md)).
   Carried on from its own page, the new Session's page takes the old one's place, so the
   phone's Back never returns to the closed Session.

<p>
  <img alt="An Idea's sheet on a phone, its Session row saying Carried on by itself after the Session stopped, just now, in the spotlight" src="../screenshots/carried-on-by-itself-phone-light.png" width="250">
  <img alt="An Idea's sheet on a desktop, its Session row saying Carried on by itself after the Session stopped, just now, in the spotlight" src="../screenshots/carried-on-by-itself-desktop-light.png" width="500">
</p>

With **Carry on after a Session stops** on in Settings, as it starts, k-factory carries on by
itself a Session it saw running that stopped without you, so you rarely need step 2. When Claude
Code was working on a turn, the Prompt is sent; when the turn was yours, it is typed and waits.
The new Session's row says **Carried on by itself after the Session stopped**, with the time. A
Session that keeps stopping soon after it starts gets three tries; then its page says it wasn't
carried on again, and **Carry on** is yours
([ADR 0068](../adr/0068-a-session-that-stops-by-itself-carries-on.md)).

A Session closed from somewhere else, such as another Device, says **This Session was closed**
on its page; its **Carry on** goes on in the same conversation in a new Session, and **its
Idea** opens the Idea's sheet.

## Recover an Idea's work

<p>
  <img alt="Recover on a phone for Share sheet: Unsaved work in the spotlight, listing share.md as Changed above a Save to a branch button, then its one Closed conversation" src="../screenshots/recover-phone-light.png" width="250">
  <img alt="Recover on a desktop for Share sheet: Unsaved work in the spotlight, listing share.md as Changed above a Save to a branch button, then its one Closed conversation" src="../screenshots/recover-desktop-light.png" width="500">
</p>

When Carry on can't help, tap **⋯** (More) on the Session's page, then **Recover…**; or tap
**Recover** on the notice that its conversation couldn't be found; or open the Idea's sheet and
tap **Recover** at its foot
([ADR 0033](../adr/0033-recover-is-a-pane-in-the-idea-sheet.md)).

- **Unsaved work** comes first when the Idea's worktree, or the Workspace folder for an Idea
  with none, has anything uncommitted, since that is what can be lost for good. Its label counts
  the changed files, and they sit in a well that scrolls after eight, its foot fading while more
  files are below, so **Save to a branch** stays in reach: it commits all of it, new files
  included, to a new `rescue/` branch,
  and says its name. Your working tree, staged changes and current branch stay as they were.
  With nothing uncommitted, one line under the conversations says `Nothing unsaved in the
  folder`.
- **Conversations** lists every conversation the Idea has had, with how many on the right of its
  label, newest first, each with its Stage, its state and how its last reply began. Open one to read it in the Chat view, then
  tap **Carry on** at its foot: it goes on in a new Session at the Idea's Stage. While a Session
  still runs in that conversation, the foot says so and offers **Open Session** instead.

If k-factory's page won't load at all, `scripts/k-factory recover` on the
Host prints the same conversations and the command that saves the work: see
[recovery](../recovery.md).

## When the Host can't be reached

<p>
  <img alt="A Workspace's board on a phone under the notice Can't reach the Host, in the spotlight: Last read just now, The page updates by itself once the Host answers" src="../screenshots/host-lost-phone-light.png" width="250">
  <img alt="A Workspace's board on a desktop under the notice Can't reach the Host, in the spotlight: Last read just now, The page updates by itself once the Host answers" src="../screenshots/host-lost-desktop-light.png" width="500">
</p>

- The page keeps what it last showed, under **Can't reach the Host** with how old it is. The
  notice can't be dismissed, and goes by itself once the Host answers
  ([ADR 0040](../adr/0040-losing-the-host-is-a-notice-with-the-datas-age.md)).
- What needs the Host is off meanwhile and says **Waits for the Host**: Moves, adding, Send,
  Carry on, Close, Stop, Save to a branch and the rest
  ([ADR 0041](../adr/0041-actions-that-need-the-host-wait-for-it-in-their-own-box.md)).
  Opening sheets and pages, switching views and Appearance still work.
- Text you leave in a field, like a title, notes or a Prompt, is kept on this Device and saved
  once the Host is back
  ([ADR 0050](../adr/0050-an-edit-left-while-the-host-is-lost-is-held-on-the-device.md)).
- If nothing loaded at all, tap **Retry**. If the Host stays away, see
  [recovery](../recovery.md#k-factorys-page-doesnt-load).

## Not synced yet and Not applied

<p>
  <img alt="A Workspace's board on a phone, the notice A change wasn't applied: Dark mode in the spotlight, and a warning sign on Dark mode's chip" src="../screenshots/not-applied-phone-light.png" width="250">
  <img alt="A Workspace's board on a desktop, the notice A change wasn't applied: Dark mode in the spotlight, and a warning sign on Dark mode's chip" src="../screenshots/not-applied-desktop-light.png" width="500">
</p>

- **Not synced yet:** a change made on the board while GitHub couldn't be reached. The Idea's
  chip and sheet say so, and the next sync writes it to the Issue. Nothing to do.
- **A change wasn't applied:** GitHub changed the same thing first, so GitHub's value is kept.
  The board's GitHub line says so in place of its last read, **A change wasn't applied:** and the
  Idea's title (with more than one, **2 changes weren't applied:** and the first Idea's title);
  tap the title to open its sheet. On Home, the Workspace's card counts it with what else needs
  you. The note leads the Idea's sheet: which change and why, with GitHub's value and yours side by
  side (**Show all** opens a long one). Settle it:
  - **Keep GitHub's** clears the note; nothing else changes. It is the sheet's default while
    the note shows.
  - **Use mine** puts yours back: a title saves at once; notes ask first, since they replace
    the Issue's body (GitHub keeps its edit history), so tap **Replace notes**; a place reads
    **Move back to** its Stage (or **Finish**) and Moves the Idea. The next sync writes it to
    the Issue, and the Idea says Not synced yet until then. Any Move you make settles a place
    that wasn't applied.

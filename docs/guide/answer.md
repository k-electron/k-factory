# Answer

Reply to a Session that is Waiting, so its agent doesn't sit idle. You do it many times a day,
mostly on a phone, in one or two taps from where you land.

## Open the Session

<p>
  <img alt="A Waiting Session's page on a phone, the Reading and Terminal switch at its foot in the spotlight" src="../screenshots/view-switch-phone-light.png" width="250">
  <img alt="A Waiting Session's page on a desktop, the Reading and Terminal switch at its foot in the spotlight" src="../screenshots/view-switch-desktop-light.png" width="500">
</p>

On the board, a chip whose Session waits for you, with a question mark (see [Check](check.md)),
has **Answer** beside it; one that rang the bell has **Open Session**. Tap it, or the same button
on the Session's row on Home. On a phone the Session's page opens in the Reading view, at the
question; on a wider screen, in the view you used last. Tapping the chip itself still opens the
Idea's sheet, whose Session row has the same button. At a computer, **N** opens the next
Session that needs you from anywhere, and **V** switches its view (see
[Configure](configure.md), Settings' Keyboard).

Opened any other way, the Session's page opens on the view you used last on this Device. On a phone, the first time,
that is the Reading view. **Reading** and **Terminal**, at the foot of the page under the Compose
field or the terminal's keys, switch between the **Reading view** and the **Terminal view**;
your choice is kept on this Device. A switch changes nothing else: the terminal keeps its size. Each switch is a step: the
phone's Back returns to the view before. The address names the view (`?view=reading` or
`?view=terminal`), so a link opens the Session in that view, whatever this Device chose last.

The top of the page names the Idea, its Stage and its Workspace, as its sheet does; the model is
in the context meter's details. The arrow at the top left, **Up**, goes to the Idea's sheet over its board, and the phone's Back goes
where you came from. Opened from the sheet, both take you back to it, past any view you switched,
and neither adds a step to the phone's history.

## Read the conversation

<p>
  <img alt="A Waiting Session in the Reading view on a phone: Claude's first Grill question and its recommendation, in the spotlight, under the Waiting for you notice" src="../screenshots/reading-phone-light.png" width="250">
  <img alt="A Waiting Session in the Reading view on a desktop: Claude's first Grill question and its recommendation, in the spotlight, under the Waiting for you notice" src="../screenshots/reading-desktop-light.png" width="500">
</p>

The Reading view shows the Session's conversation as a page, with Markdown. Tool calls and
thinking are folded: tap one to open it. **Copy** beside your message, or under a reply or a code block, puts
its text on the clipboard: a message or reply as Markdown, a code block as its code alone. It opens on the latest turns, loads older ones as you
scroll up, and new turns land as Claude Code writes them. Scrolled up, **Go to latest** takes
you back to the end, and says when new turns have landed below.
If the conversation didn't load, as when the Host couldn't be reached, **Retry** asks again.

## Answer a question in the terminal

<p>
  <img alt="A Waiting Session in the Reading view on a phone: the Waiting for you notice, with Answer in terminal in the spotlight" src="../screenshots/answer-in-terminal-phone-light.png" width="250">
  <img alt="A Waiting Session in the Reading view on a desktop: the Waiting for you notice, with Answer in terminal in the spotlight" src="../screenshots/answer-in-terminal-desktop-light.png" width="500">
</p>

Claude Code asks permission, its own questions and plans in its terminal dialogs, so while a
Session is Waiting, the Reading view says **Waiting for you** at the top.

1. Tap **Answer in terminal**. The Terminal view opens on the question.
2. Pick the answer with the arrow keys and tap ↵, or type it.

**Send** under the Reading view is off while Waiting, so a message can't answer a dialog by
accident; a draft you typed stays in the field.

## Reply in the Compose field

<p>
  <img alt="A Session's page on a phone for Dark mode, the Compose field in the spotlight with a reply typed in and Send on" src="../screenshots/compose-phone-light.png" width="250">
  <img alt="A Session's page on a desktop for Dark mode, the Compose field in the spotlight with a reply typed in and Send on" src="../screenshots/compose-desktop-light.png" width="500">
</p>

When Claude Code has finished its turn and asked you something in plain text, as a Grill does:

1. Type your reply in **Message Claude Code** at the bottom of the Reading view. Enter starts a
   new line.
2. Tap **Send**. Your message goes into Claude Code's input and is sent, and the field clears.

A draft outlives a reload. Switching to the Terminal view carries it into Claude Code's input,
not sent, so you can finish it there.

A Session k-factory just opened has its Stage's Prompt typed in Claude Code's input and not sent.
Until it is sent, the line over the field says **A Prompt waits; Send adds your words under
it.** Sending a message then sends both: the Prompt, a blank line, and your words under it.
To send the Prompt alone, switch to the Terminal view and press Enter there.

## Use the Terminal view

<p>
  <img alt="A Session's Terminal view on a phone: Claude Code with the Build Stage's Prompt typed in and not sent; the row of extra keys is in the spotlight on a phone, the terminal on a desktop" src="../screenshots/terminal-phone-light.png" width="250">
  <img alt="A Session's Terminal view on a desktop: Claude Code with the Build Stage's Prompt typed in and not sent; the row of extra keys is in the spotlight on a phone, the terminal on a desktop" src="../screenshots/terminal-desktop-light.png" width="500">
</p>

The Terminal view is the real Claude Code, through tmux. Tap it to bring up the keyboard.
A web address in it, such as a pull request's, opens in a new tab when you tap it (one on
the Host's own machine, in the Preview), and the keyboard stays down; on a desktop, Cmd-click it (Ctrl-click off a Mac).

- With the keyboard down, a row of extra keys gives what a phone keyboard lacks: Esc, Tab,
  ⇧Tab, ^C, the arrows and ↵ (Enter).
- With the keyboard up, a shorter row sits above it: Esc, Tab, ⇧⏎ (a new line in Claude Code's
  input, without sending), ↵, the arrows, Paste and Close keyboard, which puts the keyboard away.
- On an iPhone, **Smart typing** lets you type into the Session with autocorrect, suggestions
  and swipe typing. It is on by default; its switch in the keys row turns it off for this
  Session on this Device.
- If the connection drops, as it does when a phone sleeps, the terminal says **Reconnecting…**
  once the drop has lasted a moment, so a blip shows nothing.
  What you type meanwhile is kept and sent once it is back. Waking the phone checks the
  connection too: one that died while it slept, even if it still looked open, is replaced within
  a few seconds, and what you typed into it arrives once.
- On a computer or a tablet held wide, the Workspace's Pipeline sits beside the Session, its
  Idea marked. Drag the line between them, or focus it and press the arrow keys, to make the
  Pipeline wider or narrower, from 320 px to half the screen; the terminal refits to what is
  left, and this device keeps the width.

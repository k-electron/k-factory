# Check

Does anything need me, and is the work moving? This is the job you do most, many times a day,
and it takes no taps: each page answers it as it opens.

## See every Workspace at a glance

<p>
  <img alt="Home on a phone: Needs you in the spotlight, with one row for Share sheet waiting at the Grill stage in alpha and its Answer button; under it the Sessions tile, 0 of 6 with your turn on 6, then the alpha and beta Workspace cards" src="../screenshots/home-phone-light.png" width="250">
  <img alt="Home on a desktop: Needs you in the spotlight, with one row for Share sheet waiting at the Grill stage in alpha and its Answer button; under it the Sessions tile, 0 of 6 with your turn on 6, then the alpha and beta Workspace cards" src="../screenshots/home-desktop-light.png" width="500">
</p>

**Home** opens on what needs you, across every Workspace. Under **Needs you**, each Session
that needs you has a row: its Idea, with a question mark while it waits or a bell if it rang,
over its Stage and Workspace, such as "Grill stage · alpha". Waiting Sessions come first, then
an Idea's Session that **Exited** or **Stopped** by itself, then the bells. Tap **Answer** on a
Waiting row to go straight to its question (on a phone, in the Chat view, where **Answer in
TUI** opens it in the TUI view), or **Open Session** on a bell to open its page. A Session that
ended by itself is something to fix: **Carry on…** says why it ended and offers **Carry on**,
which starts it again with its conversation, or **Open Session** to look first. The top row's
button is filled, as the one thing Home is for; the other rows' buttons are outlined, and a later
**Carry on…** is shaded. When nothing needs you, Home says **Nothing needs you.**, unless a change
wasn't applied somewhere, which its Workspace's card says.

Under it, two tiles show the numbers you check first. Each has a dot and a label, the number,
a word that says where the number stands, and a line that says what it means now, with the time
or count in it picked out. **Plan usage** shows your plan's fuller window and its word: **Room
left** under 75%, then **Nearing the limit**, **Limit soon** from 90%, or **Limited**. Its line
says, at the pace so far, when a window would reach its limit before it resets, such as **5h
limit by 16:40 at this pace**, or that it **Lasts until it resets at 14:20**. Tap it for both
windows. **Sessions** counts the Sessions at work out of those running, such as **2 of 3**, with
**Working**, **Your turn** or **None running**, and says **All at work**, **Your turn on 1** or
**Nothing at work**. When it's your turn on any, tap the Sessions tile: Home scrolls to that
Session's row in Needs you, or to its Workspace's card if it has no row there, and the row lights
up for a moment. The Plan usage tile shows once a Session has reported it.

Your Workspaces follow. A card whose Sessions need you leads with it in words, such as
**1 Waiting** or **2 Bells**, and with **A change wasn't applied** where GitHub kept its own value
over a change of yours (see [Intervene](intervene.md)). Each card then shows its folder, how many Ideas wait in its Idea
queue and how many are on the Pipeline, and a small line for each Flow with work on it. Tap a
card to open its board. **New Workspace**, under the cards, adds another.

Under the counts, a card says what moved since you last looked at that Workspace on this phone
or computer, such as **Since you last looked: 2 Moves, 1 Session Exited**. It counts Ideas that
moved or went to Done, and Sessions that started, Exited or Stopped. Looking at the Workspace's
board counts as looking too. When the line shows, the dots of the Ideas that moved slide from
where they were to where they are now. When nothing has moved, or it's your first visit on this
device, there's no line.

## Read a Workspace's board

<p>
  <img alt="A Workspace's board on a phone: the Idea queue in the spotlight, with Offline drafts and Keyboard shortcuts and the Drop an Idea field, over the Grill and Wayfinder Flows" src="../screenshots/board-queue-phone-light.png" width="250">
  <img alt="A Workspace's board on a desktop: the Idea queue in the spotlight, with Offline drafts and Keyboard shortcuts and the Drop an Idea field, over the Grill and Wayfinder Flows" src="../screenshots/board-queue-desktop-light.png" width="500">
</p>

1. Under the top bar, a line says when the board last read GitHub, or what went wrong.
2. The **Idea queue** holds the Ideas not started yet.
3. The tabs are the Flows with work, each with how many Ideas are on it, and what needs you
   there, such as **1 Waiting**; the empty Flows wait under **More** at the end of the row. The
   board opens on the Flow that needs you, else the one that moved last. A Flow is drawn as a
   **Metro line**: its Stages as stops in order, then **Done**.
4. Each Idea sits at its Stage as a chip. A green dot means its Session is running; it ripples
   while Claude Code is working on a turn, and rests once the turn is yours.

## See whether Claude Code is working

<p>
  <img alt="A Session's page on a phone for Dark mode, its header saying Your turn in the spotlight, since Claude Code has finished and waits for a Prompt" src="../screenshots/your-turn-phone-light.png" width="250">
  <img alt="A Session's page on a desktop for Dark mode, its header saying Your turn in the spotlight, since Claude Code has finished and waits for a Prompt" src="../screenshots/your-turn-desktop-light.png" width="500">
</p>

A running Session is either **Working**, Claude Code at work on the turn you gave it, or **Your
turn**: it answered, asked you something in plain text as a Grill does, was interrupted, or is
waiting on you.

- A Working Session's chip dot ripples, and a light travels along the bottom of its page's top
  bar. Both rest once the turn is yours; the dot stays, still.
- A Session's page says it in words at the end of the line under its title, as **Grill stage ·
  alpha · Your turn**, and so does the one badge, tinted green while it runs, at the end of its
  row at the top of the Idea's sheet. A Session shows one state at a time: **Waiting for you** or **Rang the bell**
  over **Finished**, over Working or Your turn.
- While Claude Code works, **Open Session** on that row is filled and the Routes are outlined.
  Once the turn is yours, the first Route is filled instead, to move the Idea on.
- Pressing Escape or Ctrl+C in the terminal interrupts Claude Code, and the turn is yours again.

## Know when a Session needs you

<p>
  <img alt="A Workspace's board on a phone: Share sheet's chip at Grill, with its question mark, and its Answer button, in the spotlight" src="../screenshots/needs-you-phone-light.png" width="250">
  <img alt="A Workspace's board on a desktop: Share sheet's chip at Grill, with its question mark, and its Answer button, in the spotlight" src="../screenshots/needs-you-desktop-light.png" width="500">
</p>

A Session needs you when Claude Code has stopped partway through a turn for you: a permission
prompt, a question, or a plan to approve. That is **Waiting**.

- A Waiting Idea's chip shows a question mark and has **Answer** beside it, and its sheet's
  Session row says **Waiting for you**. Home lists it under **Needs you**, and its Flow's tab and its Workspace's card count
  it too, so you see it without opening anything.
- The page title counts every Session that needs you, as **(1) Home · k-factory**, so another
  browser tab or your phone's app switcher shows it too. A Session's own page ends its title
  with the question mark while it waits.
- A Session whose program rang the terminal bell while you weren't looking says **Rang the
  bell**, and its chip has **Open Session** beside it. Viewing the Session clears it.
- Waiting doesn't end when you look; it ends when you answer or Claude Code carries on. To
  answer, see [Answer](answer.md).

## Watch the meters

<p>
  <img alt="A Workspace's board on a phone, the plan meter in its header in the spotlight at 62%" src="../screenshots/meters-phone-light.png" width="250">
  <img alt="A Workspace's board on a desktop, the plan meter in its header in the spotlight at 62%" src="../screenshots/meters-desktop-light.png" width="500">
</p>

- **Plan usage** shows in its tile on Home and in the top bar of a board once a Session has
  reported it: the fuller of your plan's five-hour and weekly windows, as "5h 62%" or "Week 80%". It turns to
  attention from 75% and to danger from 90%, in words as well as colour. Tap it for both
  windows and when each resets.
- **Context fill** shows on a Session's page: how much of the model's window its conversation
  takes. A chip shows it too from 15%. Tap it for the tokens, the window, the reading's age and
  the Session's model. In the Idea sheet, on the Session's row and beside a Route that carries
  it on, it shows as a short row of ticks beside its number, lit as the window fills. Once plan usage passes 75% it shows beside it on a Session's page, and on
  a phone both show short, as their icon and number, so the Idea's name keeps its room.
- A Session stopped by the plan's rate limit says **Limited**, with when it resets. Once the
  limit resets, k-factory sends it "The plan's limit has reset. Carry on where you stopped.", and
  its work goes on by itself; its row and History say **Carried on after the plan's limit**, with
  the time. It does so once per stop, only for a Session nothing was sent to since the stop and
  no Move typed a Prompt into, and never when the reset isn't known. Text you typed into its input and didn't send goes with the
  message. Turn it off in Settings, under Plan usage
  ([ADR 0062](../adr/0062-a-session-the-limit-stopped-carries-on-once-it-resets.md)).

## When the Host can't be reached

If your phone can't reach k-factory on the Host, a notice says **Can't reach the Host** and
when the page last read it. The page keeps showing what it had and updates by itself once the
Host answers. If it never comes back, see [recovery](../recovery.md).

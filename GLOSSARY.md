# k-factory

k-factory is the owner's visual orchestrator for building software with Claude: Ideas move through a Pipeline of Stages, and each Stage runs Claude Code in a terminal.

## Language

**Owner**:
The one person k-factory serves, signed in to the tailnet.
_Avoid_: user, admin

**Intent**:
One thing the **Owner** sets out to get done, from what prompts it to the moment it is done, across as many places as it takes: catch up, answer a **Waiting** **Session**, start an **Idea** on a **Flow**. Each has one **Storyboard**.
_Avoid_: workflow, journey, use case, user story

**Storyboard**:
The designed way through one **Intent**, phone first: its steps in order, what the **Owner** sees and does at each, and how each step carries into the next. The screens follow their **Storyboards**.
_Avoid_: visual workflow, user flow, wireframe

**Host**:
The **Owner**'s own Mac or Linux machine, where k-factory and every **Session** run.
_Avoid_: server, machine

**Update**:
The **Host**'s hourly move to the newest `main`, built and tested before it replaces what runs, and taken back out, with its data, when it doesn't answer after the restart. It ends updated, up to date, or failed with a reason, and Settings shows the last one.

**Pinned Claude Code**:
The one Claude Code release k-factory is checked against in CI, with every flag, setting, hook and skill it relies on. The **Host** runs the **Owner**'s own Claude Code, which may be newer.
_Avoid_: supported version, required version

**Snapshot**:
A copy of k-factory's database, taken in the data folder's `backups/` before a migration runs. The last three are kept.

**Device**:
A phone, tablet or computer on the **Owner**'s tailnet with k-factory open.
_Avoid_: client, browser

**Appearance**:
Whether a **Device** shows k-factory light or dark: following the **Device**'s own colour scheme, or the **Owner**'s choice of light or dark, kept on that **Device**.
_Avoid_: mode, theme

**Workspace**:
A project folder on the **Host**, with its **Ideas** and its **Overrides**. One per folder.
_Avoid_: project, repo

**Missing Workspace**:
A **Workspace** whose folder is gone from the **Host**. It keeps its **Ideas** but can't open **Sessions**.
_Avoid_: broken, deleted

**Idea**:
Something the **Owner** wants built: a title and notes. It sits in the **Idea queue**, at one **Stage**, or is **Done**.
_Avoid_: task, ticket, card

**Idea queue**:
A **Workspace**'s **Ideas** that are not on the **Pipeline** yet.
_Avoid_: backlog, inbox, Queue

**Issue**:
The issue in the **Workspace**'s repo that belongs to an **Idea**, labelled `idea` and opened when the **Idea** is added. It shows where the **Idea** is: a `stage:` label named after its **Stage** (none in the **Idea queue**), and closed as completed once the **Idea** is **Done**. Changes made to it on GitHub reach the **Idea** too: its title, body, `stage:` label and closing. A change made on the board while GitHub can't be reached leaves the **Idea** **Not synced yet** until a sync writes it; where GitHub changed the same field meanwhile, GitHub's value is kept and the **Idea** says the board's edit wasn't applied. It later holds the **Idea**'s spec, with the work split into its sub-issues. The **Idea**'s sheet opens it on GitHub from its row under On GitHub.
_Avoid_: ticket, spec issue

**Outside Issue**:
An issue in a **Workspace**'s repo opened by someone outside it: GitHub's author association isn't owner, member or collaborator, the test Matt Pocock's skills use. It reaches the board only when the **Owner** labels it `idea` on GitHub, and becomes that **Idea**'s **Issue**. With no `stage:` label it starts at Triage on the Triage **Flow**, with no **Session** until one is opened (ticket 879).
_Avoid_: external issue, incoming issue, bug report

**Not synced yet**:
An **Idea** with a change on the board that its **Issue** hasn't got, such as one made while GitHub couldn't be reached. The next sync writes it.
_Avoid_: pending, dirty, offline changes

**Not applied**:
A board change to an **Idea** that a sync didn't make, because GitHub changed the same field first: its title, its notes, or its place. GitHub's value is kept; the **Idea** shows what the board had until the **Owner** settles it: keeps GitHub's, or puts theirs back.
_Avoid_: conflict, merge conflict

**Ticket**:
A piece of an **Idea**'s work: a sub-issue of its **Issue** that isn't a child **Idea**. The board shows an **Idea**'s **Tickets** in GitHub's order, ticked once closed, and locked while an open issue blocks one. They are closed on GitHub, not on the board. An open **Ticket** that nothing open blocks can be built on its own: a fresh **Session** at the **Idea**'s Build **Stage**, named for the **Ticket**, that leaves the **Idea** where it is.
_Avoid_: task, subtask, to-do

**Child Idea**:
An **Idea** whose **Issue** is a sub-issue of another **Idea**'s: a decision on a wayfinder map, run on Decide, Prototype or Research. Its parent counts how many of its children are done. A child blocked by an open issue can't be Moved until that issue closes.
_Avoid_: sub-idea, subtask, decision ticket

**Pipeline**:
The **Stages** an **Idea** moves through and the **Flows** drawn through them: a state machine. There is one global **Pipeline**; the **Owner** adds, edits, reorders and removes its **Stages** in Settings. A **Stage** that holds **Ideas** can't be removed.
_Avoid_: board, workflow

**Flow**:
One of Matt Pocock's flows as a coloured line through the shared **Stages**, in order: Grill, Small, Wayfinder, Triage, Diagnose, Prototype, Research and Decide. Small is Grill's path for work with no tickets: Grill → Implement → Retro. Each **Flow** has one line on when to pick it, its driver, edited in Settings; an **Idea** in the **Idea queue** starts on the **Flow** picked from them. An **Idea** is on one **Flow**, shown by its colour, or none in the **Idea queue**. A **Move** keeps the **Idea**'s **Flow** while it goes through the target **Stage**, else picks the first **Flow** that does. A **Stage** on several **Flows**, like Build or Retro, is an _interchange_.
_Avoid_: pipeline type, track, lane

**Metro line**:
How the board draws a **Flow**: its **Stages** as stops in order, then **Done**, in the **Flow**'s colour. A **Route** back or past a stop is drawn as an arc; a **Route** to another **Flow** is a transfer, offered in an **Idea**'s sheet and not drawn. Ideas on no **Flow** sit on an uncoloured "No Flow" line.
_Avoid_: lane, swimlane, graph

**Stop**:
One place on a **Metro line**: the **Idea queue**, a **Stage**, or **Done**. It shows the **Ideas** there.
_Avoid_: node, station, column

**AI-DLC**:
Matt Pocock's full development process, which the default **Flows** follow: Grill is the main **Flow**, and Small its path for work with no tickets; Wayfinder, Triage and Diagnose start elsewhere and join it; Prototype, Research and Decide answer one question each.
_Avoid_: SDLC, workflow

**Stage**:
One step of the **Pipeline**, with its **Prompt** template, **Return Prompt**, **Session policy** and **Launch options**.
_Avoid_: column, state, step

**Move**:
Taking an **Idea** onto, along or off the **Pipeline**. A **Move** onto or along the **Pipeline** opens or carries on the **Idea**'s **Session** by the target **Stage**'s **Session policy**; a **Move** never stops a **Session**.
_Avoid_: transition

**Route**:
A named **Move** a **Stage** offers, to another **Stage** or to **Done**, kept in order on its **Stage**: "Needs more grilling" from Spec to Grill. Of routes that share a name, an **Idea** is offered the one on its **Flow**, or the first when none is. Routes are offered first but don't restrict **Moves**; the **Move**'s **History** line keeps the route's name. A route to an earlier **Stage** is a _back move_, and the board marks it with a back arrow. A route carries a **Reason**, and may be its **Stage**'s **Suggested Route**.
_Avoid_: edge, transition

**Suggested Route**:
The one **Route** of a **Stage** that Matt Pocock's process calls for next, at most one per **Stage**, marked in Settings. The **Idea**'s sheet shows it first, as its default, with "Suggested:" and its **Reason**.
_Avoid_: recommended route, default route

**Fork**:
A **Stage** with two or more **Routes** and no **Suggested Route**, where Matt Pocock's process branches on a question only the **Owner** can answer: Grill, Wayfind, Triage, Diagnose. The sheet shows each option with its **Reason**, picks none, and one Button takes the picked one.
_Avoid_: branch, decision point

**Reason**:
A **Route**'s one line on when to take it, from Matt Pocock's guidance: at a **Suggested Route**, why his process calls for it; at a **Fork**, the driver that decides the option. Empty when none; edited in Settings.
_Avoid_: hint, rationale, tooltip

**Done**:
An **Idea** the **Owner** has finished, from any **Stage**. It has left the **Pipeline**, keeps its **History**, and comes back with a **Move**.
_Avoid_: archived, closed

**Finished**:
The mark on a **Session** still open for a **Done** **Idea**. Finishing an **Idea** whose **Sessions** run asks first: Finish leaves them running, marked Finished; Finish and close Sessions closes them, so they are **Closed** (#84, #366). A running **Session** that is Finished shows Finished in place of **Working** or **Your turn**.
_Avoid_: Done, for a **Session**

**History**:
The record of an **Idea**'s **Moves** and **Session opens**, in order.

**Session open**:
One time a **Session** was opened for an **Idea** at a **Stage**, by a **Move** or by hand. It is _carried on_ when the **Prompt** went into the **Idea**'s running **Session** rather than a new one.

**Prompt**:
The text a **Stage** gives Claude Code for an **Idea**, typed into the **Session** and left for the **Owner** to send or edit.
_Avoid_: command, message

**Return Prompt**:
The **Prompt** a **Continue** **Stage** types instead when an **Idea** comes back to it in a conversation that has already been there. Empty, the **Stage** types its **Prompt** again. Grill's points the grilling at what a detour left on the **Idea**'s **Issue**.
_Avoid_: resume prompt, follow-up prompt

**Session policy**:
Whether a **Stage** starts a **Fresh** conversation or **Continues** the **Idea**'s last one.
_Avoid_: mode

**Fresh**:
A **Session policy**: a new Claude Code conversation, in a new **Session**.
_Avoid_: new agent

**Continue**:
A **Session policy**: the **Idea**'s last conversation on its **Flow**, in its running **Session** or resumed in a new one. A detour onto another **Flow** isn't carried on.
_Avoid_: resume

**Launch options**:
The model, effort and advisor model a **Session** starts with. They are fixed for that **Session**'s life.

**Override**:
A **Workspace**'s own value for one **Launch option** of one **Stage**.
_Avoid_: setting, custom value

**Session**:
One Claude Code TUI on the **Host**, with its conversation, for an **Idea** or, as a **Workspace Session**, for its **Workspace**.
_Avoid_: terminal, run, agent

**Workspace Session**:
A **Session** that belongs to a **Workspace** rather than an **Idea**, for a job on the whole repo. It runs in the **Workspace**'s folder, has no **Issue** and is not on the **Pipeline**. **Skills setup** is the first.

**Skills setup**:
The one-time run of `/setup-matt-pocock-skills` in a **Workspace**'s repo, which writes the config the **Stages**' skills read. It is done when the repo has an `## Agent skills` heading in `CLAUDE.md` or `AGENTS.md` and `docs/agents/issue-tracker.md`. Until then the **Workspace** offers it, unless the **Owner** said Not now. Before the command is typed, k-factory writes an `AGENTS.md` into a repo that has neither file and makes the five triage labels the repo lacks; it writes over nothing (ADR 0057).

**Transcript**:
The file Claude Code writes a **Session**'s conversation to, one entry per line, which the **Chat view** reads (ADR 0025).
_Avoid_: log, history

**Chat view**:
A **Session** shown as a chat: its **Transcript**'s turns, with Markdown, and tools, thinking and unknown entries folded. It opens on the latest turns and loads older ones as the **Owner** scrolls up (#142). New turns land as Claude Code writes them, and it follows Claude Code to a new conversation (#143). While the **Owner** is at its end it follows the latest turn, and sending from the **Compose field** takes them there; anywhere else it holds their place, and its Go to latest button brings them back, saying when new turns are below (ADR 0045). One tap from the **TUI view** of the same **Session** (#141), on the floating Chat and TUI switch (ADR 0069); each **Device** opens the view last chosen on it (#146).
_Avoid_: Reading view, chat mode, web mode

**TUI view**:
A **Session** shown as its real Claude Code TUI (its terminal UI), in a terminal, through tmux.
_Avoid_: Terminal view, TUI mode

**Compose field**:
The plain web text field under the **Chat view** whose text k-factory pastes into the **Session**'s Claude Code input, the same input the **TUI view** types into (#144).
_Avoid_: compose box, chat box

**Smart typing**:
On an iPhone, typing into a **Session** the way any text field takes it, with autocorrect, suggestions and swipe typing. On unless the **Owner** turns it off for that **Session**, on that **Device**.
_Avoid_: IME mode

**Scrollback**:
The lines a **Session** printed that have scrolled off the top of its screen, which the **Owner** scrolls back through. Not an **Idea**'s **History**.
_Avoid_: history, buffer

**Waiting**:
A **Session** whose Claude Code has stopped partway through a turn for the **Owner**: a permission prompt, a question it asked, or a plan to approve. Viewing the **Session** doesn't end it; Claude Code carrying on, or the **Owner** typing into it, does (#5). Not a child **Idea** that can't be Moved until a blocking issue closes.
_Avoid_: blocked, needs input

**Running**:
A **Session** alive in tmux: **Working** or **Your turn**. Where the turn isn't known, as for a past conversation in **Recover**, it says Running.
_Avoid_: active, alive, open

**Working**:
A running **Session** whose Claude Code is at work on a turn and needs nothing from the **Owner**: from the message the **Owner** sends until Claude Code answers it, stops for them (**Waiting**), or is interrupted. Live moves only while a **Session** is Working (#354).
_Avoid_: busy, active, thinking

**Your turn**:
What a running **Session** says when it isn't **Working**: Claude Code has handed the turn back, by answering, by asking something in plain text as a Grill does, or by being interrupted, or it is **Waiting** or rang the **Bell**. A **Session** that hasn't been sent its first message is the **Owner**'s turn too, its **Prompt** typed in for them to send (#354).
_Avoid_: idle, done (and not **Finished**, which is about the **Idea**)

**Bell**:
A **Session**'s program rang the terminal bell while no **Device** was viewing it. Viewing that **Session** clears it (#5). The code calls **Waiting** and **Bell** together a Session's attention; Waiting outranks a Bell.
_Avoid_: notification, alert

**Holder**:
The terminal a **Session** takes its size from: the last one the **Owner** turned to, by viewing it on a visible page or typing into it. A hidden page lets go, and the **Session** keeps its size until the next claim (ADR 0023).
_Avoid_: active client, owner of the window

**Reconnecting**:
A terminal whose connection to its **Session** dropped, as a phone's does when it sleeps, and is being retried. What the **Owner** types meanwhile is kept and sent once it is back (ADR 0022).
_Avoid_: offline, disconnected

**Exited**:
A **Session** whose Claude Code has ended. Its page gives the exit code, or the signal that ended it. Its pane stays, so its last words can be read, until the **Owner** closes it or **Carries on**.
_Avoid_: dead, crashed (and not Finished, which is about the **Idea**)

**Stopped**:
A **Session** that tmux no longer holds because tmux or the **Host** went away, with nobody closing it. It can **Carry on**, and does by itself when k-factory saw it running (**Carry on by itself**).
_Avoid_: killed, lost

**Closed**:
A **Session** that was ended on purpose: the **Owner** stopped or closed it, or **Carry on** replaced it. The **Idea** can open a new **Session**, and **Continue** carries on its conversation there.
_Avoid_: archived (and not **Done**, which is about the **Idea**)

**Carry on**:
Opening a new **Session** where an **Exited** or **Stopped** one left off: the same **Stage**, Launch options and folder, resuming the conversation it reported last, whatever the **Stage**'s policy says now, with `Carry on where you stopped. Check the working tree first.` typed in and not sent. The old **Session** is **Closed**, so it carries on once (ADR 0026). k-factory also does it by itself: **Carry on by itself**.
If Claude Code can't find that conversation, a new one starts and the **Session** says so, on its page and in the History.
_Avoid_: relaunch, restart, retry

**Carry on by itself**:
**Carry on**, done by k-factory for a **Session** it saw running that then **Exited** or **Stopped** with nobody closing it and no clean exit (code 0, as after `/exit`), as after Claude Code crashed or the **Host** restarted. The Carry on Prompt is sent when Claude Code was working on a turn, and typed otherwise. At most three tries in a row for a **Session** that keeps stopping soon after it starts, behind a Settings Switch, "Carry on after a Session stops", that is on by default (ADR 0068).
_Avoid_: auto-recovery, auto-restart, relaunch

**Worktree**:
An **Idea**'s own git working tree and branch, which Claude Code makes at its first **Session** in a git Workspace: `.claude/worktrees/idea-<issue>-<slug>` in the Workspace's repo, on the branch `worktree-idea-<issue>-<slug>`. Every **Session** of the Idea runs there, so Ideas build side by side. **Finish** removes it once nothing in it is unsaved (#655, ADR 0061).
_Avoid_: checkout, clone, sandbox

**Instance**:
A running k-factory: the _Installed_ one on the **Host**, or a _Dev_ one for building k-factory itself.

**Recover**:
Rescuing an **Idea**'s work when **Carry on** can't, from its sheet: carrying on in any of its past conversations, in a new **Session** at its **Stage**, and saving the uncommitted work of the Idea's **Worktree**, or of the Workspace folder when it has none, to a `rescue/` branch without touching it. Either can come first (#147, #152). Each conversation says how it ended and how its last reply began, and opens read only in the **Chat view**'s layout, with Carry on at its foot (ticket 267).
_Avoid_: restore, repair

**Cleared**:
How a past conversation in **Recover** ended when its **Session** went on in a new one after `/clear`.
_Avoid_: reset, wiped

**Host unreachable**:
The **Device** can't reach k-factory on the **Host**. The page keeps showing what it last had, with its age.
_Avoid_: offline, down, disconnected (that is **Reconnecting**, for a terminal)

**Context fill**:
How much of a **Session**'s model window its conversation takes, as a share of the whole window: the tokens its Claude Code's status line last reported over the window's size, the same for every model. Empty until the first reading, never 0 (#166, #167).
_Avoid_: context usage, tokens left

**Compact first**:
A Move onto a **Continue** Stage, when the **Session**'s **Context fill** is at or past the **Owner**'s attention line, sends `/compact` with what the Stage needs to keep before it types the Stage's Prompt (#658, ADR 0063). A Checkbox under the Route, checked; Move to and a drop take that default.
_Avoid_: summarise, clear, reset

**Plan usage**:
How much of the **Owner**'s Claude plan limits is used, account-wide: the fuller of its five-hour and weekly windows, from the newest reading of any **Session**, kept after that **Session** ends (#166). Home says what it means at the pace so far: when a window would reach its limit, or that it lasts until it resets (#839).
_Avoid_: quota, credits, cost, spend

**Limited**:
A **Session** stopped by the plan's rate limit, until the time it resets.
_Avoid_: throttled, blocked

**Preview**:
The app a **Session** runs on the **Host**'s own loopback, such as a project's dev server, opened on the **Device** from a loopback link in the **Chat view**, on an address of its own on the tailnet, behind the one login (ADR 0064). It shows the app last opened.
_Avoid_: tunnel, port forward, live site

**Carry on after limit**:
The message k-factory sends a **Limited** **Session** once the limit resets: `The plan's limit has reset. Carry on where you stopped.`, sent, once per stop, to a running **Session** nothing was sent to since its stop, behind a Settings Switch that is on by default (ADR 0062). Unlike **Carry on**, it opens no new **Session**.
_Avoid_: auto-resume, retry

# Grill: Home opens on what needs you (#177)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #177 and its comments, Storyboards 1, 3 and 11, the grill of
#172 (`2026-12-13-waiting-rolls-up.md`), design language §1.7, §2, §3.2, §3.4 and §3.8, ux
principles 4, 12, 17, 18 and 24, ADRs 0026, 0031, 0035, 0047 and 0048, the triage of 13 Dec
("Grills likely to conflict", item 7), k-bench's history, and the code on `main`. The calls the
agent made are marked **(call)**.

## The Intent

Intent 1, Catch up (Check), step 1, and Intent 3, Answer a Waiting Session (Answer), step 1; the
trigger of Intent 11, Step in on a Session. Many times a day, on a phone, the first screen of most
visits. A Waiting Session nobody sees costs hours of an idle agent (ux principles, Strategy), and
Check takes no taps (principle 12). Since #172, Home's cards say `1 Waiting`, but nothing says
which Session or offers the way to it: Storyboard 3's as-built walk still goes through the board
and the Idea's sheet. Storyboards 1 and 3 are the frame (ADR 0048); this grill settles what they
leave open.

## Questions and answers

1. **Which grills clash with this one?** Triage item 7 names five tickets that change Home's
   Workspace cards: this one, #350, #364, #260 and #358. Each is settled here, and this ticket
   builds first. **(call)**
   - **#350** (what moved since the last look) adds its line under the card's counts, and its
     glide to the card's picture. This ticket keeps the card's order (name, what needs the Owner,
     folder, counts, picture), so #350 adds a line and touches nothing above it.
   - **#364** (a change that wasn't applied) adds its count to the card's first line, in the same
     component (`NeedsYouWords`) and the same order rule, after Waiting and Bell. A change that
     wasn't applied belongs to an Idea, not a Session, so it takes no Needs-you row here; its way
     in stays the board's GitHub line (Storyboard 13). The row kinds are one list in one module,
     so a later kind is one entry.
   - **#260** (New Workspace) owns where New Workspace goes and how it looks: a ghost icon Add in
     the TopBar (Storyboard 14, settled in #288). Until then, Home keeps one default Button (§3.4):
     while a Needs-you row offers its action, `+ Workspace` steps back to outline, as Add Idea
     steps back while a chip offers Answer (Storyboard 1, step 2). With nothing needing the Owner,
     it stays as it is today, and #260 changes it.
   - **#358** (a deleted Workspace's card leaving) animates the cards' list. The rows and the
     cards are two lists, keyed by Session and by Workspace, and a deleted Workspace's Sessions
     leave the state with it, so its rows never linger.
   - **#350** and **#364** were blocked by this ticket for the card; **#178** and **#186** build on
     the rows (#178 lands Answer in the Reading view at the question; #186's key opens the top
     row). Each gets a comment.
2. **What is a Needs-you row: a Session or an Idea?** A Session. **(call)** As #172 counts:
   each Waiting Session is one dialog to answer, and Storyboard 1 draws one row per Session. An
   Idea with two Sessions that need the Owner has two rows, each naming its own Stage.
3. **Which Sessions get a row?** Waiting and Bell, as #452 counts them, a Workspace Session's
   included (Skills setup, ADR 0031). And an Idea's Session that ended by itself, Exited or
   Stopped, which offers Carry on (`canCarryOn`, ADR 0026), as Storyboard 1 and Intent 11's
   trigger list. **(call)** Not a Session the Owner or k-factory closed, which needs nothing; not a
   Done Idea's, since Finish already asked whether to stop its Sessions and the work is finished;
   and not a Workspace Session that ended, since Skills setup ends by exiting when it is done
   (#355 says so on its own). Every Stopped Session shows after the Host restarts, which is true:
   each one waits to be carried on or closed.
4. **Do Exited and Stopped join the counts on the cards and the page title?** No. **(call)** §3.2
   keeps them "ambient on the chip; a notice on its page", not rolled up, and #172's grill left
   the count to this ticket. The counts stay what a Session asks of the Owner (Waiting, Bell);
   Home's rows are the one place that also lists what ended, because Home is where the Owner
   looks for "anything stuck". The card and the title keep their one function
   (`needsYouByWorkspace`, `needsYouCount`) unchanged.
5. **In what order?** Waiting, then Exited or Stopped, then Bell, as Storyboard 1 orders them:
   a dialog blocks an agent, an end stops it, a Bell only asks for a look. Within a kind, the
   Workspaces' order on Home, then the oldest Session first. **(call)** The Storyboard says
   "oldest first within each" meaning the oldest wait; the Host doesn't record when a Session
   began to wait or ended, so the order falls back to Home's order of Workspaces and each
   Session's start. Stable, so the same Home draws the same rows.
6. **What does a row say?** The Idea's chip face, its Flow's dot and title, and the attention
   icon (`MessageCircleQuestion`, `BellRing`, §1.7) with its words for a screen reader; under it,
   "Grill stage · alpha": the Stage the Session was opened at and its Workspace. An ended
   Session has no icon of its own in §1.7, so it says `Exited` or `Stopped` in words where the icon
   would be. **(call)** No new icon, since one thing has one icon and §1.7 names none for an end.
   A Workspace Session's row reads `Skills setup` with its attention icon, over its
   Workspace's name alone. **(call)** The Storyboard's "3 min ago" is
   dropped: no time is known for when a wait began, and a Session's start would mislead.
7. **What does a row do, and in which words?** The words the Idea sheet's Session row already
   uses (ticket 454), so one job has one word: **Answer** for a Waiting Session, which opens its
   page in the Terminal view, where every dialog is answered (ADR 0035); **Open Session** for an
   Exited, Stopped or Bell one, which opens its page in the Device's view, where an ended
   Session's notice offers Carry on and Close (Intent 11). **(call)** #178 later lands Answer in
   the Reading view at the question; it changes one function, shared with the sheet's row.
8. **Which control is the default?** The top row's action, the view's one default Button
   (§3.4, Storyboard 1); every other row's word is an outline Button. With nothing needing the
   Owner, Home has no Needs-you default, and `+ Workspace` stays as it is (question 1).
9. **Which component?** shadcn's Item rows in one group under a small heading, "Needs you", the
   whole row the target and its word a Button (§2.4, going into one of many things that can grow
   with data: rows, never a Button per Session). The group sits on `card` at `shadow-resting`,
   never above the cards (Storyboard 1, §1.5), using the tokens as they are. **(call)** No colour
   token changes: the attention icon takes the same `text-status-attention` the card's line uses,
   and #182 owns any change to what it means.
10. **And with nothing to do?** One calm line in the group's place: "Nothing needs you.", in
    `muted-foreground`, with no icon and no Button (principles 12, 24). With no Workspaces at all,
    Home's first-run empty state shows alone: there is nothing to need the Owner. **(call)**
11. **The ticket says the cards lead with "what needs the Owner, then running Sessions, then
    counts". Does a card add a running count?** No. **(call)** Storyboard 1 designs the card after
    the ticket was written, and draws no running count: what needs the Owner, what moved (#350),
    the counts and the picture, whose dots show where work sits. The Storyboard wins (ADR 0048).
12. **And "Missing reads in attention words, not danger"?** That is the Missing Badge's colour,
    which #182 owns (Storyboard 1's Gaps table lists it under #182). **(call)** Not here: this
    ticket changes no colour.
13. **Does it move?** The rows rise in on Home's first draw with the cards, one stagger of six
    steps at most, rows first (§1.6, Storyboard 1); never on a refresh from the Host. A row that
    comes or goes later appears or goes at once, as a count on a tab does: the icons are marks,
    and a Waiting Session gets no new motion (principle 18, §3.12).
14. **Wide screen?** The rows run full width above the two columns of cards (Storyboard 1's
    branch). The key that opens the top row is #186's.
15. **An ADR or a glossary word?** Neither. It is cheap to undo and adds no thing to the model;
    "Needs you" is a heading, not a domain word. The glossary's Waiting, Bell, Exited and Stopped
    carry it.

**UX:** Storyboard 3's as-built walk drops from 4 taps to 2 (Answer on Home, then Enter in the
terminal). Storyboard 1's outcome, "which Sessions need me", is on Home's first screen; what moved
still takes a look at each board until #350, so its walk keeps 3 taps with Answer as Home's
primary. **Docs:** design language §3.8 (Home's Needs-you rows), the guide's Check page and
first-day page, Storyboards 1, 3 and 11, the home screenshot, this record, and a retro per PR.

## Tickets

Two, each test-first:

1. Home lists the Sessions Waiting or with a Bell across every Workspace, the top one's Answer or
   Open Session its default, or says nothing needs the Owner (the walks of Storyboards 1 and 3
   move).
2. An Idea's Session that Exited or Stopped by itself joins Home's rows, after Waiting and before
   Bell, and opens its page where Carry on is (blocked by 1).

k-bench's history agrees on the order: its Workspace tile shows Waiting ahead of a Bell, and
Working and Idle never reach it.

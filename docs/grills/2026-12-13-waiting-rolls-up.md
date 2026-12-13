# Grill: Waiting and the Bell roll up (#172)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #172, Storyboards 1, 2 and 3, design language §1.1, §1.7, §3.1,
§3.2 and §3.8, ux principles 12, 16, 17, 18 and 22, ADRs 0020, 0030, 0031, 0047 and 0048, the
ux audit (`docs/research/ux-audit.md`), the triage of 13 Dec, and the code on `main`. The calls
the agent made are marked **(call)**.

## The Intent

Intent 1, Catch up (Check), steps 1 and 2, and Intent 3, Answer a Waiting Session (Answer), step
1. Many times a day, on a phone, a short visit; a Waiting Session missed costs hours of an idle
agent (ux principles, Strategy). Principle 17: "Whatever a Session needs shows on its chip, then
on its Flow tab, its Workspace card, Home and the page title, so nothing has to be opened to find
it." Today it shows on the chip alone, so Storyboard 1's as-built walk takes 4 taps and a guess at
the Flow. Storyboards 1 and 3 are the frame (ADR 0048); this grill settles what they leave open.

## Questions and answers

1. **Does this clash with another ticket's grill?** The triage's "Grills likely to conflict"
   names none for #172. Three tickets touch the same places, and each is settled here:
   **(call)** #177 (Home opens on what needs you) builds on this one's count and adds the Needs-you
   rows; this ticket adds only the card's first line, so the Workspace-card pile-up (triage item
   7) still starts with #177's build after this. #258 (Flow tabs that fit) keeps this ticket's
   words on each tab and moves the rest under More. #262 (the Session page's TopBar) turns the
   title into the Idea's chip face and keeps the mark this ticket puts at the title's end. Each
   gets a comment.
2. **What is counted: Sessions or Ideas?** Sessions. **(call)** Each Waiting Session is one
   dialog to answer, and Storyboard 1's Needs-you list has one row per Session. An Idea with two
   Waiting Sessions counts 2 on its tab and card; its chip shows one icon, as it marks the Idea.
3. **Which states?** Waiting and Bell, as the ticket and §3.2's row say. **(call)** Exited and
   Stopped stay out of the count for now: §3.2 makes them ambient on the chip and a notice on
   their page, not rolled up. Storyboard 1 lists them among Home's Needs-you rows (#177); if they
   join the page title's count, #177 says so and changes the one function that counts.
4. **What do the words say?** `1 Waiting` with `MessageCircleQuestion`, and `1 Bell` or
   `2 Bells` with `BellRing` (§1.7), in the Attention colour, as the chip's icons are (§1.1).
   **(call)** Both kinds show when both are there, Waiting first, as Waiting outranks a Bell
   (glossary). The glossary's words, short enough for a tab; the chip's longer "Rang the bell"
   reads badly with a number. Never colour alone: the number always has its word beside it.
5. **Where on the Flow tab?** After the Flow's dot, name and Idea count: the icon and its words.
   A Workspace Session (Skills setup) is on no Flow, so it counts on its card and the title only
   (ADR 0031). A Done Idea's Finished Session that rings counts on its Flow's tab, since its chip
   sits on that line's Done stop. The tab's accessible name reads the same words.
6. **Where on the Workspace card?** First under its name, before the folder, one line:
   `1 Waiting · 1 Bell`, each with its icon. **(call)** §3.8: "A Workspace card shows what needs
   the Owner first, then its counts"; Storyboard 1 leads the card with it. With nothing needing
   the Owner the line isn't there: the calm "Nothing needs you." is Home's own, under #177. A
   Missing Workspace still shows its line: its Sessions can still wait.
7. **Which tab does a board open on?** The Flow with a Waiting Session, else one with a Bell,
   else the Flow that moved last, as Storyboard 1's step 2 designs. **(call)** Ties go to the
   board's own order of lines, so the same board opens the same way. It decides only as the
   board opens: a Session that starts Waiting while the Owner looks at another tab never pulls
   the tab away (principle 12, nothing moves under the Owner). A `?flow=` in the address wins,
   and so does the panel beside a wide screen's terminal, which shows the open Session's line.
8. **The ticket says "the TopBar". Which TopBar, and what shows?** The Session page's, its own
   Waiting or Bell icon at the end of its title, as Storyboard 2's TopBar designs it ("at its
   end the chip's mark") and Storyboard 3's step 4 takes away. **(call)** The Home and board
   TopBars take no count: Storyboard 1 designs both without one, and Home's answer is #177's
   Needs-you rows. The mark is an icon, not a control (§1.7's rule is about controls), in the
   Attention colour, with the chip's words ("Waiting for you", "Rang the bell") for a screen
   reader. It goes as the attention goes; the Live dot that takes its place is #354's.
9. **What is the page title?** `(n) Place · k-factory` (§3.1), n the Waiting and Bell Sessions
   across every Workspace, with no prefix at 0. **(call)** The Place is what the place's own
   heading names (principle 16): `Home`; a board, its Workspace's name; an Idea's sheet, its
   Recover pane and a past conversation, the Idea's title; Workspace settings, `Workspace
   settings`; a Session, its Idea's title (`Skills setup` for a Workspace Session); Settings,
   `Settings`; a Stage's editor, the Stage's name; the Design page, `Design`. Before the state
   arrives, the route's name where it doesn't come from the state, else `k-factory` alone. It is
   one function of the route and the state, set in one place, so no page can forget it.
10. **Does it move?** Each count's words fade in as they come (§1.6 rule 1); as they go they
    leave at once, as a tab's Idea count changes today. **(call)** A fade out would hold the
    words out of the flow for `close`, which a tab and a card line have no room for; the tab's
    width changes only as words come or go.
    No decoration: the icons are marks (§3.12, "Where it never goes").
11. **An ADR or a glossary word?** Neither. It is cheap to undo, so it fails the "hard to
    reverse" test, and it adds no thing to the model: Waiting and Bell are the glossary's.

**UX:** Storyboard 1's as-built walk drops from 4 taps to 3 (the board opens on Grill, so no tab
to find), and Storyboard 3's from 6 to 5; both Status lines say so. **Docs:** design language
§3.1 (the board's opening tab) and §3.2 (what carries Waiting and Bell), the guide's Check page,
Storyboards 1, 2 and 3, the home and board screenshots, this record, and a retro per PR.

## Tickets

Two, each test-first:

1. Waiting and Bell show in words on their Flow tab and Workspace card, and a board opens on the
   tab that needs the Owner (the walks of Storyboards 1 and 3 move).
2. The page title names the place and counts what needs the Owner, and a Session's TopBar shows
   its own Waiting or Bell (blocked by 1, which adds the count).

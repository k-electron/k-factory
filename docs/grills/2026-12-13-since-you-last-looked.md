# Grill: Home says what moved since you last looked (#350)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #350 and its comment, Storyboard 1, the grill of #177
(`2026-12-13-home-needs-you.md`, question 1), design language §1.2, §1.6, §3.8, §3.9 and §3.12,
ux principles 1, 12, 15, 17 and 24, ADRs 0046 and 0048, and the code on `main`. The calls the
agent made are marked **(call)**.

## The Intent

Intent 1, Catch up (Check), step 1: "does anything need me, and what moved since I last looked,
across Workspaces". Many times a day, on a phone, in a short visit. Since #177, Home answers the
first half with its Needs-you rows; nothing answers the second, so a Move an agent's Route made
reads the same as one from a week ago, and Storyboard 1's walk takes 3 taps for two Workspaces.
A wrong line costs little (the board is one tap away); a missing one costs a visit to every
board.

## Questions and answers

1. **Where does the line go, and what does it touch?** Under the card's counts, above its
   Pipeline picture, as #177's grill settled: the card keeps its order (name, what needs the
   Owner, folder, counts, picture) and this adds one line. Caption style (§1.2), digits for
   counts (§4).
2. **What counts as moved?** In the card's Workspace, since the last look **(call)**:
   - each **Move** that didn't finish its Idea, a Move to Done as not planned among them: "2 Moves";
   - each Move that finished one, said apart, since Done is the outcome the Owner cares most
     about: "1 Idea Done";
   - each of its Ideas' **Sessions** that started: "1 Session started";
   - each of its Ideas' Sessions that **Exited** or **Stopped** by itself: "1 Session Exited",
     "1 Session Stopped" (glossary words keep their capitals, §4). A **Closed** one was ended on purpose, so it isn't news.

   A Workspace Session (Skills setup) is left out, as #177 left its end out of Needs you: it is
   setting up, not the work. The parts read in that order, joined by commas, after "Since you
   last looked:"; with none, no line.
3. **What is the last look, and where is it kept?** The Device's (§3.9), never the Host's: a
   value in `deviceStorage.ts` per Workspace. **(call)** It records what the Device saw, not the
   Device's clock, because Moves and Sessions are stamped by the Host's clock and the two can
   differ: the newest Move's time and the newest Session's start it saw (both the Host's), and
   the Sessions that were still running then. A Move or Session newer than those, or a Session
   that was running and has now ended by itself, is news.
4. **When is the look taken?** While the Owner can see the place **(call)**: Home looks at every
   Workspace, a board at its own, on the first draw and with each change from the Host while the
   page is visible, written after each draw. Coming back into view starts a new visit. So leaving a board leaves its
   look as the Owner last saw it, and a hidden page (the phone locked, another app) takes none.
   #350 says "written when the Owner leaves"; keeping it current while shown gives the same
   result without depending on the order pages unmount in, which would let Home read the board's
   look before the board had written it.
5. **Does Home's line change while the Owner watches?** No. The words are counted once a visit,
   against the look Home opened with, and held until the next visit **(call)**: a line that
   appears, or live counts that wrap to a second line, would push the picture down (§1.6 rule 3),
   and a Move made on screen is already shown by the picture's glide (ticket 247). A visit is a
   page draw or the page coming back into view, so a phone unlocked on Home says what moved
   meanwhile. (Revised after review: the first call kept live counts, which could shift.)
6. **What does a first visit say?** Nothing: with no look kept for a Workspace, nothing moved.
   A new Workspace's card says nothing until its first look.
7. **How does the picture show it?** On Home's first draw, each dot whose Idea Moved since the
   last look starts where the Idea was before the first of those Moves (the Idea queue, a Stage on
   its Flow's line, or Done) and glides to where it is now, by the picture's own `decor-glide`
   (§3.12), once its card has risen, so the rise doesn't hide it. **(call)** The old place is read
   from the Move itself (`fromStageId`, `fromDone`), on the Idea's own Flow when that Flow has the
   Stage, else the Flow that does; an Idea whose old Stage is gone has no old place and is drawn
   where it is. The glide is decoration and `aria-hidden`; under reduced motion no old place is
   drawn at all, and the moved dot fades in where it is (§1.6 rule 8). A refresh from the Host
   starts no glide of this kind (rule 11), and a live Move glides as it always has.
8. **Does the board say anything?** No. Storyboard 1's step 2 draws no "since" on the board; the
   board is where the Owner looks, so its look clears the card's line.
9. **When does a look go?** With its Workspace (§3.9): each write drops the looks of Workspaces
   the state no longer has.

## Clashes

None open. #177 merged first and left this line's place under the counts; #364 changes the
card's first line, not this one.

## Docs

The guide's Check page says what the line means; design language §3.8 and §3.9; Storyboard 1's
as built and budget; the home screenshot if it changes (it doesn't: the seeded Device has no
look).

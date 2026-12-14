# Grill: the Session page's TopBar, foot band and More (#262, #263, with #174 and #190)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #262, #263, #174 and #190, Storyboards 2, 3, 4, 11 and 12 (the
Session page's TopBar is designed once, in Storyboard 2), design language §1.4, §1.7, §2.1, §2.3,
§3.1 and §3.2, ux principles 5, 7, 16, 19, 22 and 25, ADRs 0034, 0035, 0039, 0047 and 0048, and the
code on `main` after #434 (More with Add Idea…). The calls the agent made are marked **(call)**.
Triage flagged one clash to settle here first: the foot band (#262 against #190; #352, the third,
was closed as not planned).

## Questions and answers

1. **Who owns the foot band, #262 or #190?** **(call)** #262 builds it and owns its layout and
   the promise that switching views never resizes the Session; #190 owns the motion on the page:
   notices sliding in over the top, the views' cross-fade, the Reconnecting badge's 400 ms grace
   and the terminal's fade-in. #190's acceptance "a view switch causes no layout shift and no
   resize" is met by #262 first and kept by #190. That settles triage's clash 4.
2. **How does a switch not resize the Session, when only the Terminal view has a key row?**
   **(call)** The key row keeps its space in both views: under the Reading view it is still laid
   out, hidden and inert, and the Reading view (conversation and Compose field) covers the
   terminal and that space together. The terminal's box is the same in both views, so tmux is
   never resized by a switch (#190's "the key row keeps its space").
3. **Where in the foot does the view switch go?** **(call)** In a band of its own at the very
   foot, under the Compose field in the Reading view and under the key row in the Terminal view.
   Storyboard 2 drew the switch above the Compose field; at the very foot it stays in one place
   in both views, so a switch moves nothing, not even itself, and it sits where the thumb rests
   (principle 19). The Storyboards are redrawn to match.
4. **What is in the band?** A full-width ToggleGroup, **Reading** and **Terminal**, each with
   its icon and its word (§1.7: only Up, Close, Add, Settings, Workspace settings and More go as
   an icon alone; §2.3: two fixed views of one thing applied at once), at the target size, 44 px
   on a coarse pointer and 36 px on a fine one (§1.4). The draft-carry failure's Callout stays on
   it. The band is the same height in both views.
5. **And with the phone's keyboard up?** The band goes, as the TopBar does: the page is what
   fits above the keyboard, and the Compose field or the typing keys sit on it.
6. **On a wide screen?** The same band at the foot (Storyboard 2's Wide screen branch, principle
   25), with no key row, so again nothing changes size.
7. **Must the key row fit at 390 px?** Yes (Storyboard 3's gap, the walks' "gap 262"): its keys
   share the row's width rather than scrolling it sideways, 44 px tall on a coarse pointer.
   **(call)** Ten keys can't each be 44 px wide in 390 px; their width is #175's, which sizes
   controls by pointer everywhere.
8. **What names the place in the TopBar?** The Idea's chip face, as it lands from the chip
   (Storyboard 2): its Flow's dot, its title on up to two lines, never cut to a word, then the
   chip's marks, the Waiting or Bell icon and the Live dot (a ring once Finished). **(call)** The
   Live dot shows as the chip's does today; whether it ripples only while Claude Code works is
   #354's.
9. **What does the subtitle say?** "Build stage · alpha", the words of the Idea sheet's header,
   so the thread reads the same. A Workspace Session's: its Workspace. The model moves into the
   context meter's Popover, under the Session's numbers.
10. **How does the title get its room beside the meters and More?** **(call)** The context
    meter goes short (its icon and number, as the plan meter already is from 75%, ADR 0039)
    whenever the plan meter shows beside it on a phone; its bar and words stay in its Popover.
    Storyboard 2 asked for at least half the bar, which two meters and More can't leave on a
    412 px phone (they take about 150 of its 400 px, short as they go); the title takes all
    they leave, on two lines, and the check is the ticket's own: at least its first 20
    characters show.
11. **What is the arrow called?** **(call)** "Up", on every TopBar: it goes to the parent place
    everywhere (§3.1), and the phone's own Back is another thing. One component, one job, one
    name (principle 25). The guide says "the arrow at the top left goes up" already.
12. **What does More hold (#263)?** Add Idea… (#434), then **Recover…** (`LifeBuoy`), a
    separator, and **Close Session** (`Square`, danger text) at its foot (Storyboard 11, step 2;
    §2.1). No Open Idea: Up already opens the Idea's sheet (Storyboards 2 and 12). A Workspace
    Session's More has Add Idea… and Close Session, no Recover (it has no Idea).
13. **Does Close Session ask first?** No: Carry on undoes it (principle 9). It lands where Up
    goes, in place of the Session's entry (§3.1, ticket 400). A failure is a Callout at More, and
    the page stays (§3.10). While the Host can't be reached the row is off and says "Waits for
    the Host" (ADR 0041).
14. **The notices' actions (#263)?** Exited and Stopped both offer **Carry on** (default) and
    **Close Session** (outline), §3.2. "This Session has ended" offers Carry on, its words "Carry
    on continues its conversation in a new Session." The lost-conversation notice offers
    **Recover** (outline, `LifeBuoy`) beside its Dismiss (Storyboard 12, step 1).
15. **Which notice shows (#174)?** One at a time, the most urgent first: the Session's end, then
    a lost conversation, then Waiting over the Reading view, then Limited (§3.2; built in #174).
16. **Order of the work?** #174 (no blockers, smallest), then #262 on its page, then #263 on
    #262's TopBar, each its own PR, merged before the next starts on the same file.
17. **Does this need an ADR?** **(call)** No. Every call is cheap to change and lives where it
    applies: design language §1.7, §3.1 and §3.2, and the Storyboards.

**UX:** the Session page names its Idea in full, the view switch is in words at the thumb, and
stepping in is two taps from the TopBar. Nothing on the page moves when the view changes.

**Domain:** no new words. "Up" is already the TopBar's arrow in §3.1 and the Storyboards; the
glossary's Session, Recover, Carry on and Close Session hold.

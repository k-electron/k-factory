# Retro: ticket 364, the board's GitHub line and Home's Workspace card say when a change wasn't applied (this PR)

**Went well**

- Small and on the client: the Host already sent each Idea's not-applied notes, so the line, the
  card and the count are three pure functions in `githubStatus.ts`, unit-tested, and two
  components that read them. No API change.
- Storyboard 13's walk caught a real move fault on the first run: the line's link, made a 44 px
  target by growing to `h-11` on a phone, made the line taller while a change waited, so settling
  it shifted the board under the sheet (§1.6 rule 3). The link now reaches past the line's own
  height with a negative margin, so the line keeps its height either way and the walk shows no
  shift.

**Went badly**

- My first phone spec looked for the GitHub line while the Idea's sheet was still open; the
  sheet makes the board inert, so the line wasn't there to find. The spec goes Back to the
  board first now (the test was wrong, not the app).
- The tap-target check came as a second Red after the first, since I saw the link needed one
  only once I was writing the component. A third came from recording the demo: the link's
  underline was drawn on the anchor, which doesn't carry it to the title's truncating span, so
  on a phone, with no hover, the title didn't read as a link. The span carries it now.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the Needs you list's new prop was named `calm`, which didn't say what it held
  (Mysterious Name); it is `nothingElseNeedsYou` now, with its reason in its comment. The line
  and the card count changes the same way, each field GitHub overruled being one change; the two
  small sums are kept apart, one per caller, rather than shared.
- Spec: each acceptance criterion has its test: the line names the Idea and its link opens the
  sheet; two changes read `2 changes weren't applied`; Home's card says it; settling returns
  both; Storyboard 13's walk passes at 2 taps, now from any Flow tab. Beyond the ticket, Home no
  longer says **Nothing needs you.** while a card says a change wasn't applied, since the two
  would contradict each other.

**Findings that affect real use:** none to file.

**Did the UX drift?** No. The link is the step's primary action as the Storyboard draws it; the
board's one default Button stays Add Idea.

**Did the way through drift?** It came in: 2 taps from any Flow tab, where it was 2 from the
tab that held the Idea.

**Did the docs drift?** The guide's Intervene and Check pages and Storyboard 13 (step 1 as
designed, its gap closed) change with this PR; #364 leaves the order.

**Cleared up with the merge:** the branch and its worktree go with the merge.

**One change for next time:** when a control grows to a thumb's target inside a line that comes
and goes, keep the line's height the same in both states from the start.

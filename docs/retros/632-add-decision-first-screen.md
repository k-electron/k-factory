# Retro: ticket 632, Add decision in an iPhone's first screen (this PR)

**Went well**

- Measuring before deciding. With no WebKit on the build box, Storyboard 8's world measured in
  Chromium at the iPhone 14's 390 × 664 gave each section's top and bottom, so the grill could
  weigh real pixels: Add decision was 154 px short, and moving On GitHub alone left it 12 px
  short, which is why Move to moves too.
- The fix is an order rule the sheet already had for queued Ideas, made general: On GitHub leads
  with the evidence once there is a PR. Every walk from Storyboard 5 to 18 and every sheet spec
  passed at the iPhone's size in Chromium.

**Went badly**

- Storyboard 14's gap note outlived its ticket (#262) and failed only on the iPhone, where the
  narrower screen made the expected gap. #647 caught stale gaps in the Storyboards' text but not
  in a walk's `belowFirstScreen` note.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: two helpers in `OnGitHub.tsx` had near-identical names (`issueNotes`,
  `issueHasNotes`); now `hasIssueRowNotes` and `issueRowSpeaks`. The rule that an Issue with
  something to say still leads had no test; the spec now holds it with an Idea that has no
  Issue. `MoveToSection` works out the Routes again rather than taking them from `IdeaMoves`; kept,
  since passing them across the sheet would tie two sections together for one list.
- Spec: both acceptance criteria are met by design (walks 8 and 14); the iPhone run itself is
  GitHub's, since WebKit isn't here.

**What CI found:** the glossary spec's tap on Open a Session was lost. With On GitHub now
above that fold, the tap took the focus from the Issue field, the field closed on blur, On
GitHub shrank, and the button moved out from under the press before its click. The field now
closes once a press that took the focus is over (`afterPress` in `OnGitHub.tsx`). Only the
phone run of the whole e2e suite would have shown it; the specs run here were the sheet's.

**Findings that affect real use:** the lost tap, fixed here; none to file.

**Did the UX drift?** No: the Storyboards' order by the job now holds on the Owner's phone, and
Storyboards 5, 6, 8 and 14 say what is built.

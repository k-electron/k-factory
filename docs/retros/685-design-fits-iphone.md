# Retro: issue 685, Settings' k-factory tab cut Show the design language on an iPhone (this PR)

**Went well**

- The issue's own suggestion was a phone test at 390 x 664 in the phone project, so the fit no
  longer depends on the iPhone run. It failed first at 54% in view.
- Measuring the tab showed the cause. Plan usage had grown a switch with a three-line
  description (ticket 656), and it sat above Design. With real meters, Plan usage grows taller
  still. Tighter rows would have won 20 px and lost them again to the meters. Design now comes
  before Plan usage: its Button is in the first screen however tall Plan usage gets.

**Went badly**

- Under four workers, the docs screenshot of Recover failed once on a pixel count. It passed
  twice alone, on main and on this branch. It's the kind of flake #678 fixed, and I'll file it
  if it shows again.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the sections' rise order follows the new order (the flair test's list), so the
  stagger still runs top to bottom.
- Spec: both criteria hold. Storyboard 18's walk asks for Design in the first screen, and the
  new phone test holds it there at 390 x 664. Storyboards 17 and 18 and the guide say the new
  order. Storyboard 17 now says that on an iPhone, Plan usage's switch falls just below the
  first screen.

**Findings that affect real use:** this is one. On the Owner's iPhone, the way to the Design
page was half under the fold.

**Did the UX drift?** Yes, on purpose: Design moved above Plan usage. The docs screenshot is
retaken.

**Did the docs drift?** No. The guide's k-factory list, its screenshot and Storyboards 17 and
18 change in this PR. The branch and worktree go with the merge.

**Change**

- None.

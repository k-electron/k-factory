# Retro: ticket 264, Stages and Routes put in order by a handle, a Place, and a More (two PRs)

**Went well**

- Split in two, as the grill planned: part 1 (the editor's Place as one pick of places, each
  Route row's one More) stood alone and replaced Move up and Move down; part 2 added the drags.
  Each part's Red came first, against the ticket's own gestures.
- One `ReorderList` serves both lists: the Stages in Settings and a Stage's Routes in its editor,
  with the board's lift (6 px with a mouse, a 300 ms hold with a finger), a slot, a glide in, and
  the keyboard on the handle. Escape on a held Route puts it back without closing the sheet.
- The only dnd-kit package stays `@dnd-kit/core`; nothing was installed. The slide is k-factory's
  own: the others are moved by transform from where they were measured as the drag began.

**Went badly**

- The first drag reordered the page while the finger moved, and Chrome counted each reorder's
  glide, cut short by the next, as layout shift (about 0.1 per drag), reported at the finger's
  lift. Ruled out first, one at a time: the slot's look, the overlay, the landing glide. Reorders
  400 ms apart showed none; 120 ms apart did. The fix keeps the page's order still during a drag
  and lays it out again only on the drop, when each row is already where its transform drew it.
- The ticket's gesture, the 12th Stage onto the 5th on a phone, dropped on the first place:
  dnd-kit scrolls a list held within a fifth of its edge, and on a phone those two rows span most
  of the screen, so the list scrolled away under the finger. A held row now scrolls the list only
  within a tenth of its edge. A test that started the drag at the screen's very top hid this for
  a while; it now centres both rows, as a thumb would.
- A drag on a page still rising from its first draw lifted the wrong row; the drag tests wait
  until the page's animations are done, as a finger would.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: `ReorderList` takes a row and its lifted view as render functions, so the Stage
  row's link and the Route row's fields stay with their owners; `StageRowText` is shared by the
  row and its lifted view rather than copied. The keyboard state lives beside the pointer state
  in one `moving`, so there is one way a row is held. The handle is a Button, 44 px on touch,
  named "Drag <Stage>" or "Drag Route <name>".
- Spec: every acceptance line has its test: the 12th Stage onto the 5th in one gesture, saved,
  with no layout shift; "After <Stage>" in Place moves it in one choice; Space and the arrow
  keys move a Stage; a Route row shows its handle, name, target and one More with Move up, Move
  down and Remove Route. Screenshots: the docs' Settings screenshot shows the handles, and the
  demos show part 1 and part 2 before and after.

**Findings that affect real use:** the autoscroll edge, fixed here. Nothing filed.

**Did the UX drift?** Storyboard 16's steps 2 and 3 now match as designed; its #264 gap is closed
and the budget's Retro row is 2 taps as built.

**Did the docs drift?** The guide's Settings and Edit a Stage sections say how to drag and how the
keyboard moves a row; the Settings screenshot shows the handles.

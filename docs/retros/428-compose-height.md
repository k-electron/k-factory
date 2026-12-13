# Retro: issue 428, Send gave the Compose field's height back with a jump (this PR)

**Went well**

- A probe that listed each layout shift's sources on Send named both movers at once: the field's
  form (its top 46 px lower once a two-line message cleared) and Go to latest's band, which sits
  on the field's top edge. The conversation itself didn't move: its view grows at the foot.
- One small helper, `glideThrough`, measures what will move, makes the change and slides each
  from where it was drawn to where it lands by transform. The browser counts no shift, and the
  Red check (0.009) passed 3 of 3 with the rest of the spec, 33 runs in all.

**Went badly**

- The issue suggested holding the field's height until the message lands, then shrinking it;
  shrinking later still moves the form's top, so that alone would only have moved the jump. The
  glide had to come with it either way, and on its own it is enough.
- What rides on the field is found by a mark (`data-rides-on-field`) beside it under one parent:
  a new thing on that edge must carry the mark, or it jumps.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. The field still grows a line at once while the Owner types; that
  follows a keystroke and is outside this ticket.
- Spec: both criteria met: the phone check under 0.001 with only transform and opacity animating,
  and Storyboard 11's Redirect walk sending a message that wraps, its Gaps row dropped.

**UX drift:** a rule the docs didn't have: the Compose field gives back its height by a glide.
Design language §3.8 now says so.

**Way through:** no change; the Redirect walk still takes 2 taps.

**Did the docs drift?** Storyboard 11's Redirect section and walk named the jump; fixed. The
branch and worktree go with the merge.

**Change**

- When a box shrinks, list the layout shift's sources before choosing a fix: they name every
  element that has to glide, including ones positioned off the box's edge.

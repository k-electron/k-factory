# 48. Every Intent has a Storyboard before its screens

Amended by ticket 835: only layers that float above the page cast a shadow. The resting and raised
levels, and the lift between them, are gone; the page's own surfaces sit flat on their border or
shade. Floating, overlay and dragged stay.

From the grill of 12 Dec 2026 (`docs/grills/2026-12-12-intent-storyboards.md`). Five calls
there are the Owner's. The Owner answered one ("shades", call 2: that shades meant shadows as well as shading); the other
four were not put to the Owner, and their defaults stand until the Owner says otherwise: the
Owner walks the changed Storyboards on a real iPhone after each wave, when it suits, and that walk
gates no merge (call 1); the eighteen Intents stand as drafted, with the two unbuilt ones as
future Storyboards (call 3); a fresh-context agent is the outside reviewer (call 4); and the rule
lives in `docs/ux-principles.md` and this ADR, not in a thirteenth principle (call 5).

The Owner asked: each intent must get the best visual flow designed for it, and each action the ideal shadcn component, with beautiful motion, transitions, colors, glows, shades, animations and the like. ADR 0047 picks each control from what the Owner is doing on one screen, but nothing designs
the way through the screens: each place is right on its own while the Idea sheet carries five
jobs' controls at once and the Session page can't reach its own Idea. The design language and the
audit were also graded only by the agent that built them.

## Decision

- **An Intent** is one thing the Owner sets out to get done, from what prompts it to the moment it
  is done, across as many places as it takes. Each belongs to one Job of the UX philosophy.
  `docs/storyboards/README.md` lists them; the list grows with the product, and every UI change
  either changes an Intent's Storyboard or adds an Intent.
- **A Storyboard** is the designed way through one Intent, on a phone first: its trigger and
  outcome, how often, the context and the cost of a mistake; each step's place and address, what
  the first screen shows, its one primary action and the actions beside it, each with its ADR 0047
  guide row and shadcn component; the move from each step to the next by a §1.6 rule, the shared
  element that carries the thread, and each step's decoration from §3.12; the tap budget; the
  states; and where the app as built differs, with the ticket that closes the gap. One Markdown
  file per Intent in `docs/storyboards/`.
- **The order is Storyboard, then components, then surface.** ADR 0047's check runs for each action
  inside a step, and its first answer names the Intent and step it serves. Motion, colour and glow
  apply per step from the design language as ADR 0029 and ADR 0046 set it, with two rules of the
  Storyboard's own: one thread (what the Owner acts on stays visibly the same thing from step to
  step) and the outcome lands (the last step shows where the thing went).
- **The frames are the real app.** A Storyboard e2e per Intent walks its steps at a phone's size,
  in WebKit at an iPhone's width and in Chromium for the motion measurements, holds the tap budget
  and the primary action in the first screen at each step, and saves a picture of each step outside
  the repo. An Intent whose Storyboard adds a place or a pattern gets a throwaway phone prototype
  before its tickets.
- **ADR 0030's steps, one level up.** The grill names the Intents and steps a change touches; the
  spec's UX section opens with the Storyboard as built and as designed, and the Storyboard changes
  in the spec's first ticket, before its screens; each UI ticket names its Intent and steps and
  passes its Storyboard e2e; review checks the steps against the Storyboard; the retro asks whether
  the way through drifted.
- **Shadows and shades are decoration.** Asked whether "shades" meant shadows, given that the
  design language kept the page flat, the Owner answered that shades meant shadows as well as shading. So the flat page
  goes, under the Owner's rule for decoration (ADR 0046: it has to look good with the theme and color scheme), and §1.5 changes from "the page is flat and borders separate it" to
  this:
  - **Elevation** is five levels, each a token with a light and a dark value taken from Primer's
    own shadows: _resting_ (a card or chip on the page), _raised_ (a card lifted under a mouse),
    _floating_ (popovers, menus, a Select's list), _overlay_ (sheets and dialogs) and _dragged_
    (a chip in a drag). Nothing outside `components/ui/` names a shadow of its own. Since a shadow
    barely shows on a dark page, an elevated surface in dark also takes a lighter shade.
  - **Shades** are tonal steps of the neutral surfaces, each a token per Appearance from Primer's
    own: _inset_ (a well set into the page), _band_ (a sheet's header, a group's ground) and
    _raised_ (an elevated surface's face). A surface may also shade from its own colour towards a
    step, lit from the top, in OKLCH. A shade is neutral, or Decor at the wash alpha; a shade of a
    meaning colour is a mark and keeps to §1.1.
  - **Within the contrast rules.** Text on every shade, and over the worst point of every
    shading, keeps 4.5:1 and markers 3:1, in both Appearances, tested as the Decor blends are. A
    border that shows a control's edge stays at 3:1: a shadow adds depth and never replaces it.
  - **Never as meaning.** Elevation and shade never mark status, selection or focus: Selected
    stays `accent` with its border, focus stays `ring`. Page notices stay flat bands (ADR 0040),
    and §3.12's "never" list holds for shadows and shades as it does for washes and glows.
  - **Smooth.** Box-shadow never animates: a change of level fades a pre-drawn shadow layer by
    opacity while the surface moves by transform (§1.6 rule 1).
  - **In a Storyboard**, each step names its elevation and shade as it names its §3.12 block.
- **An outside review.** A reviewer that built none of it, with a fresh context, gets the
  Storyboard, the docs and the saved pictures, not the code or the builder's notes, and grades each
  step. Its findings block like any review's. The Owner walks the changed Storyboards on a real
  iPhone after each wave, when it suits; that walk is not a merge gate.

## Considered Options

- **Keep ADR 0047 per screen.** It fixed one screen at a time and left places that several Intents
  cross with no one primary action (#257, #262, #263).
- **Call it a workflow.** The Owner's word, but GLOSSARY.md already keeps "workflow" away from the
  Pipeline and the AI-DLC, and a Flow is a line of Stages; a third meaning would blur all three.
- **Drawn frames, in Figma or as pictures in the repo.** No designer is in the loop, and drawn
  frames drift from the app. A walk of the real app can't drift without failing.
- **The Owner signs off each Storyboard.** ADR 0030 turned down a per-spec sign-off; the Owner asked
  to send feedback, not be a step. The iPhone walk is the Owner's, on the Owner's time.
- **Keep the page flat ("shades" as tints only).** The grill's default, since Primer is flat and
  §1.5 said so. The Owner answered that shades meant shadows as well as shading, so depth on the page is in.
- **Shadows of any size where a screen wants one.** Tailwind's own `shadow-md` and `shadow-lg`
  are what floats wear today. Without levels, each screen picks its own depth and the dark
  Appearance, where a black shadow vanishes, gets none; five tokens per Appearance hold it to
  Primer.
- **Close the open audit tickets into the Storyboards.** Each was found on real screens; they stay
  tickets, each naming its Intent, and the three on shared places are reshaped once their
  Intents' Storyboards are drawn.

## Consequences

- The open `ux-audit` tickets (#254 to #264) and the older ones under #169 wait for their Intent's
  Storyboard, a docs-only PR; #257, #262 and #263 are reshaped first.
- `docs/agents/ux.md`, AGENTS.md, CLAUDE.md, CONTRIBUTING.md and the design language's head point at
  Storyboards in the first ticket of the spec that follows this ADR.
- A check holds the index and the Storyboard files and e2e to one another.
- §1.5 of the design language changes in the spec's docs ticket; the elevation and shade tokens,
  their contrast tests and a Design page section follow in its own ticket, and what floats today
  moves onto them. Screens take resting elevation and shades step by step, as their Storyboards
  design them, not in one sweep.
- Intent and Storyboard are glossary words; ADR 0047's first question is about an action, so
  `docs/agents/ux.md` renames it.

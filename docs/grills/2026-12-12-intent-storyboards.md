# Grill: a Storyboard for every Intent (ADR 0048)

12 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below marked **(stand-in)** is the agent's, taken from VISION.md, PRINCIPLES.md,
`docs/ux-principles.md`, `docs/design-language.md`, ADRs 0028 to 0030, 0046 and 0047, GLOSSARY.md,
the open `ux-audit` tickets (#254 to #264) and the Owner's asks summarized here. Calls that only the
Owner can make are listed apart at the end, each with the default this draft proposes. Nothing
here is the Owner's answer until the Owner says so. The Owner answered one of them on Dec 12
(call 2, "shades"); the rest were not put to the Owner and take their defaults.

## The Owner's asks, summarized

Dec 12, replying to a note that the design language and philosophy look right on paper but were
graded by the builder and never tried on a real iPhone:

- Each intent must get the best visual flow designed for it, and each action the ideal shadcn component.
- All of it with beautiful motion, transitions, colors, glows, shades, animations and the like.

Earlier, Dec 10 and 11: pick the right component for the problem being solved, for example whether starting an idea calls for a row of seven or so buttons or an easily extended drop-down with a single button to choose from, and apply this kind of thinking everywhere, to past and future work alike; not to narrow this to drop-downs, since it applies to every other kind of poor UI choice too (ADR 0047); decorative colors, gradients, glows, motion and the like are allowed, as long as they look good with the theme and color scheme. (ADR 0046); every transition and movement has to be smooth, without exception (ADR 0029); reduced-motion variants need not be shown to the Owner; this UX push should instil UX discipline, so that later features are designed in line with it from the start (ADR 0030).

## What is new

ADR 0047 picks each control from what the Owner is doing on one screen. It never asks what the
Owner is trying to get done across screens, so each place is right on its own and the way through
them is nobody's design: the Idea sheet carries five jobs' controls at once (#257), the Session
page can't reach Close or the Idea (#263), Capture works only from a Workspace's board. The new
rule puts a level above it: first the way through, then the component for each action on that
way, then the motion and colour that carry the Owner from one step to the next.

## Questions and answers

**1. What is an "intent" in k-factory?** (stand-in) One thing the Owner sets out to get done,
from what prompts it to the moment it is done, across as many places as it takes. "Start an Idea
on a Flow" is one; "the Idea sheet" is not (it is a place several Intents cross), and neither is
"choose a Flow" (an action inside one). Four levels, from the top:

| Level  | What it is                                                        | Where it is set out                |
| ------ | ----------------------------------------------------------------- | ---------------------------------- |
| Job    | One of seven kinds of work, ranked by frequency and cost          | ux-principles, Strategy            |
| Intent | One thing to get done, trigger to outcome, in one Job             | `docs/storyboards/README.md` (new) |
| Step   | One moment of an Intent, in one place (page, sheet, Dialog, view) | the Intent's Storyboard            |
| Action | What the Owner does at a step: go, look, choose, act, enter text  | the step, by ADR 0047's guide row  |

**2. That clashes with two words already in use. Which wins?** (stand-in)

- GLOSSARY.md lists "workflow" under _Avoid_ for both Pipeline and AI-DLC, and a Flow is a line of
  Stages. Repo text calling the Owner's request for a visual workflow per intent a workflow would make three things share
  a word. The artifact is a **Storyboard**; the Owner's asks stay as summarized.
- ADR 0047's first question is called "The intent" but asks about one control ("going somewhere,
  looking, choosing, acting or entering text"). That is an Action in the table above. ADR 0048
  keeps ADR 0047's check and has its first answer name the Intent and step the control serves;
  `docs/agents/ux.md` renames that line when the docs land.
- **Intent** and **Storyboard** go into GLOSSARY.md. ADR 0046 kept Decor and glow out of it as
  design-language words; these two are different because every grill, spec, ticket and review
  will name them, and the Owner already said "intent".

**3. Is the list of Intents fixed?** (stand-in) No. It grows as features arrive, like a set in
ADR 0047. Every UI change either changes the Storyboard of an Intent on the list or adds an
Intent, and the grill says which.

**4. What are the Intents?** (stand-in) Taken from the jobs table, VISION.md, the routes in
`web/src/route.ts` (Home, Workspace, an Idea's sheet and its Recover pane, a past conversation,
a Session, Settings with a Stage's editor, the Design page) and `docs/research/feature-inventory.md`.
Most frequent first within each Job; the places each one crosses today in brackets.

| #   | Job       | Intent                                                                                 | Crosses today                                  |
| --- | --------- | -------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 1   | Check     | Catch up: does anything need me, and what moved since I last looked, across Workspaces | Home, Workspace board                          |
| 2   | Check     | Watch a Session work                                                                   | Workspace board, Idea sheet, Session           |
| 3   | Answer    | Answer a Waiting Session, from noticing it to the Session running again                | Home, board, Idea sheet, Session               |
| 4   | Answer    | Talk a Stage through: a back and forth of many turns, Grill the example                | Session (Reading view, Compose field)          |
| 5   | Review    | Judge what an agent did: its conversation, Issue, Tickets, branch and PR               | Idea sheet, Session, GitHub                    |
| 6   | Steer     | Move an Idea on: take a Route, Move to any Stage, drag, and land in its Session        | board, Idea sheet, Session                     |
| 7   | Steer     | Start an Idea on a Flow from the Idea queue                                            | board, Idea sheet, Session                     |
| 8   | Steer     | Branch off a decision: add a Child Idea and follow it                                  | Idea sheet                                     |
| 9   | Steer     | Finish an Idea, with or without its running Sessions                                   | Idea sheet                                     |
| 10  | Capture   | Capture an Idea before it is forgotten                                                 | board only                                     |
| 11  | Intervene | Step in on a Session: Close it, redirect it, Carry on                                  | board, Idea sheet, Session                     |
| 12  | Intervene | Recover: rescue a lost conversation or work left in the folder                         | Idea sheet's Recover pane, a past conversation |
| 13  | Intervene | Settle what the board and GitHub disagree on (Not applied, Not synced yet)             | Idea sheet, board                              |
| 14  | Configure | Set up a Workspace: pick its folder, create it, run Skills setup                       | Home, New Workspace, Session                   |
| 15  | Configure | Tune a Workspace: rename it, its Overrides, delete it                                  | Workspace settings sheet                       |
| 16  | Configure | Shape the Pipeline: Stages, Prompts, Routes, the Flows' lines                          | Settings, a Stage's editor                     |
| 17  | Configure | Tune k-factory itself: Appearance, see the Update                                      | Settings                                       |
| 18  | Configure | Look over the design language as it renders                                            | the Design page                                |

Not built, listed so their Storyboards are drawn before their screens: **be told when something
needs me** outside the app (ux-principles 18 leaves Web Push open) and **capture from anywhere**
(#10 crosses one place today; Capture is daily and costly to miss). Losing the Host, a dropped
connection and a failed action are states every Storyboard draws (principle 6), not Intents.

**5. What is the visual workflow the Owner asked to have designed for each Intent as a thing in the repo?** (stand-in) A Storyboard: one
Markdown file per Intent in `docs/storyboards/`, with an index (`README.md`) that is the
inventory above. Each one holds:

- **The Intent:** its Job, its trigger, its outcome, how often, the context (phone or desk,
  one hand, mid-Session), what a mistake costs. These are the grill fields of `docs/agents/ux.md`,
  lifted from a control to the Intent.
- **The steps, on a phone first:** for each, the place and its address, what the first screen of
  a 390 px wide phone shows top to bottom, the one primary action, the actions beside it with
  each one's guide row (ADR 0047) and shadcn component, and the way back (Back or undo).
- **The moves between steps:** which §1.6 rule carries the Owner from each step to the next, what
  stays put as the shared element, and the decoration on each step from §3.12's building blocks.
- **The budget:** taps from where the Owner lands (principle 12), counted.
- **The branches:** empty, loading, failed, offline, Waiting, and the wide screen where it shows
  more at once.
- **As built and as designed:** where they differ, the gap names its ticket.

The frames are the real app, not drawings: a Storyboard e2e per Intent walks its steps at phone
size, asserts the budget and that each step's primary action is in the first screen, runs the
motion checks on each move, and saves a picture of each step. Pictures stay out of the repo, as
demo videos do (CONTRIBUTING.md). An Intent whose Storyboard adds a place or a pattern gets a
throwaway phone prototype (`/prototype`) before its tickets, so the way through is tried before
it is built.

**6. Why not draw it in Figma, or as pictures in the repo?** (stand-in) There is no designer and no
Figma in this loop, and drawn frames drift from the app the day after they are drawn. Text plus an
e2e that walks the real app can't drift without failing. The pictures it saves are what the
outside review and the Owner look at.

**7. How do the open audit tickets fold in?** (stand-in) None is closed or absorbed: each was
found against real screens and stays a ticket. Each gains a line naming its Intent and step. Three
are about places several Intents cross, so what is primary there depends on those Intents'
Storyboards, and they are reshaped once those are drawn:

| Ticket | Intent                       | Treatment                                                                  |
| ------ | ---------------------------- | -------------------------------------------------------------------------- |
| #254   | 6 Move an Idea on            | Kept; waits for Storyboard 6                                               |
| #255   | 8 Branch off a decision      | Kept; waits for Storyboard 8                                               |
| #256   | 5 Judge what an agent did    | Kept; waits for Storyboard 5                                               |
| #257   | 3, 5, 6, 11 (the Idea sheet) | Reshaped after Storyboards 3, 5, 6 and 11: one primary per arriving Intent |
| #258   | 1 Catch up                   | Kept; waits for Storyboard 1                                               |
| #259   | 10 Capture, 1 Catch up       | Kept; waits for Storyboards 1 and 10                                       |
| #260   | 1 Catch up, 14 Set up        | Kept; waits for Storyboards 1 and 14                                       |
| #261   | 14 Set up a Workspace        | Kept; waits for Storyboard 14                                              |
| #262   | 2, 3, 4 (the Session page)   | Reshaped after Storyboards 2, 3 and 4                                      |
| #263   | 11 Step in, 12 Recover       | Reshaped after Storyboards 11 and 12, with #262 (same TopBar)              |
| #264   | 16 Shape the Pipeline        | Kept; waits for Storyboard 16                                              |

"Waits" means for a docs-only PR, not for a spec: a Storyboard is a page of text. The older audit
tickets under #169 (#172 to #192) get the same line. #253, #265, #266 and #267 are done; their
screens become steps of Storyboards 7, 16, 18 and 12 as built.

**8. How do motion, colour and glow apply per Storyboard without fighting the flair spec?**
(stand-in) The flair spec (#238, ADR 0046, design language §1.5, §1.6 and §3.12) says _what_ may
move or glow and _where_; the page transitions (#189) say how places cross over. A Storyboard adds
_when_ in the way through, and invents nothing: each move between steps names its §1.6 rule, and
each step's decoration names its §3.12 building block. Two rules per Storyboard:

- **One thread.** The thing the Owner acts on stays visibly the same thing from step to step: the
  Idea's chip, title and Flow colour carry from board to sheet to Session as §1.6 rule 5's shared
  element. A step where the thread breaks (a cut, a new page that doesn't say whose it is) is a gap.
- **The outcome lands.** The last step shows where the thing went: the chip glides to its Stop,
  the Session starts in view, the meter glows once. That is the Intent's moment of delight, and
  it uses what §3.12 already allows.
  A step that needs a block §3.12 lacks adds it to the design language first (ADR 0030). Reduced
  motion stays in the checks and out of the pictures shown to the Owner.

"Shades" was the one word the docs didn't settle: §1.5 keeps the page flat, so it went to the
Owner as call 2, and the Owner answered that shades meant shadows as well as shading. Elevation and tonal shades join
decoration, inside Primer in both Appearances, and §1.5's flat rule changes as call 2 records.
Each step's decoration in a Storyboard names its elevation and shade as it names its §3.12 block.

**9. How is it held from inception?** (stand-in) The same seven points as ADR 0030, one level up:

- **Grill:** names the Intents the work serves, or adds one, and records the steps it changes.
  ADR 0047's per-control questions are answered inside each step.
- **Spec:** the UX section opens with the Storyboard: which Intent, which steps, as built and as
  designed. A Storyboard changes before its screens do, in the spec's first ticket.
- **Tickets:** each UI ticket names its Intent and steps; its acceptance criteria include the
  Storyboard e2e for that Intent passing at its budget.
- **Review:** the Spec reviewer checks the steps against the Storyboard; the Standards reviewer
  checks its rules (budget, primary in the first screen, one thread, the moves).
- **Outside review:** a third reviewer that built none of it, with a fresh context, gets only the
  Storyboard, the docs and the saved pictures, not the code or the builder's notes, and grades each
  step. A miss blocks like any review finding. This answers "self-graded" as far as agents can.
- **Checks:** every Intent in the index has a Storyboard file and an e2e that walks it; a
  Storyboard e2e runs in WebKit at an iPhone size as well as Chromium, where the motion
  measurements run.
- **Retro:** "did the UX drift?" also asks whether the way through drifted: a step added, a tap
  more, a thread broken.
- **A real iPhone:** no agent can check it. See the Owner's calls.

**10. In what order, and what runs beside the work in flight?** (stand-in)

1. This grill, ADR 0048 and the glossary terms (this branch). The Owner's calls below.
   ADR 0048 is accepted when this branch merges, as every ADR is; the spec's docs ticket wires it
   into the docs.
2. A spec, then a docs ticket: the Storyboard template and index, `docs/agents/ux.md`, AGENTS.md,
   CLAUDE.md, CONTRIBUTING.md and the design language's head pointing at Storyboards, and §1.5's
   elevation and shades (call 2).
3. In parallel: the elevation and shade tokens with their Design page section; the Storyboards, four docs tickets by Job (Check and Answer; Review and Steer;
   Capture and Intervene; Configure), each written as built, then as designed, each graded by the
   outside reviewer; and one ticket for the Storyboard e2e harness, walking Intents as built.
4. The audit tickets, each as soon as its Intent's Storyboard merges; #257, #262 and #263 reshaped
   first.
5. New tickets for the gaps the Storyboards find (capture from anywhere, a broken thread).
   Unaffected and carrying on: PR #274 (page transitions) and PR #275 (visual flair) in review, which
   become the moves and decoration Storyboards cite, and #276 (CI).

**11. Does this conflict with a principle?** (stand-in) No conflict found. Principle 11 (shadcn
suited to the problem) is the Owner's call for the best-suited shadcn component for each Action. Principle 9
(phone first) is why frames are drawn at a phone's width. "Principles before speed" is why audit
tickets wait for a docs PR instead of building screen-first. One gap, not a conflict: PRINCIPLES.md
has no line about designing the way through, and only the Owner adds principles (see below).

## The Owner's calls

Each has the default this draft proposed. Call 2 went to the Owner and is answered; the others
were not put to the Owner, so their defaults stand until the Owner says otherwise.

1. **A real iPhone.** The builder and its reviewers can't hold a phone. Will the Owner walk the
   changed Storyboards on the iPhone, and how often? Default: after each wave of merged UI work the
   builder lists the Intents that changed, each with its steps, and the Owner walks them when it
   suits; notes become tickets. Not a gate on any merge (ADR 0030 turned down a per-spec sign-off).
   **Default stands.**
2. **"Shades".** Design language §1.5 keeps the page flat: only what floats gets a shadow. If the
   Owner means shadows and depth on the page itself, that changes Primer's flat look, which only
   the Owner can judge. Proposed default: tints and depth within §1.5 as it stands (washes, glows,
   shadows on what floats), no shadow on the flat page.
   **Answered by the Owner, Dec 12.** Asked whether "shades" meant shadows, given that the design
   language keeps pages flat, the Owner answered:

   > Shadows and shades

   So the flat-page default goes. Shadows (elevation) and tonal shades are decoration, under the
   Owner's earlier rule for it: decorative colors, gradients, glows, motion and the like are allowed, as long as they look good with the theme and color scheme. What follows is the stand-in's reading
   of how, for ADR 0048 and the design language's §1.5:
   - **Elevation.** Surfaces may rest above the page, not only float over it. Five levels, each a
     token with its own light and dark value taken from Primer's shadows: resting (a card or chip
     on the page), raised (a card lifted under a mouse), floating (popovers, menus, a Select's
     list), overlay (sheets and dialogs) and dragged (a chip in a drag). Nothing names a shadow of
     its own. A dark page barely shows a shadow, so in dark an elevated surface also takes a
     lighter shade: there, height reads as much by tone as by shadow.
   - **Shades.** Tonal steps of the neutral surfaces, each a token per Appearance from Primer's
     own: a well set into the page, a band (a sheet's header, a group's ground) and an elevated
     face. A surface may also shade from its colour towards a step, top-lit, in OKLCH. A shade is
     neutral, or Decor at the wash alpha; a shade of a meaning colour is a mark and stays where
     §1.1 puts it.
   - **Within the rules.** Borders stay where they show a control's edge (3:1); a shadow adds
     depth and never replaces one. Text on every shade and over every shading's worst point keeps
     4.5:1, markers 3:1, in both Appearances, tested as the Decor blends are. Elevation and shade
     never mark status, selection or focus (Selected stays `accent` with its border, focus stays
     `ring`). Box-shadow never animates: a change of level fades a shadow layer by opacity while
     the surface moves by transform (§1.6 rule 1). Page notices stay flat bands (ADR 0040), and
     §3.12's "never" list holds for shadows and shades too.
3. **The Intent list.** These are the Owner's goals, so the Owner confirms them, chiefly the two
   not built (be told when something needs me; capture from anywhere). Default: the eighteen above,
   the two unbuilt ones as future Storyboards. **Default stands.**
4. **Outside review.** Is a fresh-context agent that built nothing "outside" enough? Default: yes,
   plus the Owner's iPhone walk in call 1. **Default stands.**
5. **A thirteenth principle.** Whether "every Intent has a designed way through before its
   screens" belongs in PRINCIPLES.md, which only the Owner changes. Default: it lives in
   ux-principles and ADR 0048, not PRINCIPLES.md. **Default stands.**

## The stand-in's own calls

Made here, reversible, and open to the Owner: the words Intent and Storyboard; Storyboards as
Markdown plus an e2e, not pictures in the repo; 390 px WebKit as the phone frame next to the
Pixel 7 the e2e uses; the four-way parallel split by Job; audit tickets waiting for a docs PR rather
than starting now.

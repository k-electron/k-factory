# Grill: one number style and one status set (ticket 836)

18 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from ticket 836 and its parent 828, the sibling tickets 837 to 840,
PRINCIPLES.md (9, 11), GLOSSARY.md, the design language (1.1, 1.2, 1.7, 2.2, 3.2, 3.12, 4), ADRs
0039, 0046, 0048 and 0059, the grill on Working and Your turn (ticket 354), and the code on `main`
at 642a575 (`Meter.tsx`, `ContextMeter.tsx`, `PlanMeter.tsx`, `SessionRow.tsx`, `IdeaHistory.tsx`,
`HomePage.tsx`, `RecoverPane.tsx`, `IdeaSessionStart.tsx`, `TerminalPage.tsx`, `FlowTabs.tsx`,
`DesignComponents.tsx`, `ui/badge.tsx`, `attention.ts`, `turn.ts`, `ending.ts`, `index.css`).
The calls the agent made are marked **(call)**.

## The Owner's asks, summarized

A count, a percentage or a state should read the same on every page. Keep the codebase tight:
delete the duplicate rather than wrap it, reuse what `ui/` already has, net lines go down, be
pragmatic, design on the phone first, build everything from shadcn components.

## What is there today

- **Tabular figures:** 2 changing numbers use them (`MeterPopover`'s readout, `ContextFill`),
  plus 4 on the Design pages. About a dozen don't: the context and plan popovers ("84,000 of
  200,000 tokens", "5h 62%", reset times), the chip's context words, `StopCount`, the Waiting and
  Bell counts, Home's card counts, Progress's folds and the chip's "3 of 5 done", the Idea queue's
  Show all 12. No denominator or unit is muted anywhere.
- **Badges:** 17 `<Badge>` call sites in 8 files. 10 show a state: the Session row's three
  (state, Waiting or Bell, Finished), Reconnecting, Recover's two, No Session yet, Home's Missing,
  and the specimen's four. 7 are labels (Launch options, a file's change, a Workspace name in the
  folder picker, `StopCount`, a Stage in the specimen).
- **Drift:** Missing is `outline` in the specimen, `attention` on Home; the specimen's Stopped is
  `destructive`, the app's `outline`; its "2 Waiting" is the accent Badge, which 1.1 forbids for
  status. The Session row says "Your turn" beside a "Waiting for you" badge, one state twice.
  `FlowTabs`' More is `text-foreground/60` in light only. State words live in `attention.ts`,
  `turn.ts` and `ending.ts`.

## Questions and answers

1. **Which states make the set?** The glossary's: Working, Your turn, Running (Recover, where the
   turn isn't known), Waiting ("Waiting for you"), Bell ("Rang the bell"), Finished, Exited,
   Stopped, Closed, No Session yet, Reconnecting, Missing. The ticket's "idle" is Your turn (the
   glossary avoids idle); "done" for a Session is Finished. **(call)** Nothing in the set is
   "failed": failing work stays a danger notice, Callout or meter level.
2. **Which colour and mark does each take?** One colour role each from 1.1, and one mark from 1.7:
   Working, Your turn and Running take Live with the filled dot (rippling only while Working, ADR
   0059); Finished takes Done with the ringed dot; Waiting and Bell take Attention with
   `MessageCircleQuestion` and `BellRing`; Missing takes Attention with `FolderX`, new in 1.7;
   Reconnecting takes the Spinner; Exited, Stopped, Closed and No Session yet are neutral and carry
   words alone, since no colour needs a second cue (1.1).
3. **Is Missing attention or neutral?** **(call)** Attention, as Home has it: the Workspace can't
   open Sessions until the Owner restores its folder or deletes it, which is 1.1's "needs the Owner
   soon". The specimen changes.
4. **Exited and Stopped are danger in 1.1 and in the specimen. Are they?** **(call)** No. The app
   already draws them as ambient (3.2: ambient on the chip, a neutral notice on the page) and a
   Stopped Session carries on by itself. 1.1's Danger row drops "or stopped"; danger stays for work
   that failed and for a meter past its last line.
5. **What is a status in code?** A lookup and a Badge, as the ticket says: `STATUS`, keyed by
   state, holds each one's label, tone and mark, and `StatusBadge({ state, children? })` draws it
   (children only for longer words of the same state, "Exited with code 1"). `statusOf(session)`
   picks a Session's one state. The words in `attention.ts`, `turn.ts` and `ending.ts` move into
   `STATUS` and are deleted there.
6. **Which Badge variants?** **(call)** A status Badge is filled: `secondary` for a neutral, Live
   or Done state with its mark, `attention` for one that needs the Owner. `outline` is a label,
   never a status. `default`, `destructive`, `ghost` and `link` then have no caller and are deleted
   from `ui/badge.tsx`, its default becoming `secondary`.
7. **One badge per Session, or three?** **(call)** One. `statusOf` ranks them: not running, its
   ending (Closed, Exited, Stopped); running, Waiting, then Bell, then Finished, then Working, then
   Your turn, the order the Live dot already follows. The Session row's `SessionBadges` and
   `TurnWords` go; the badge trails the row's first line ("Session at Grill · opus"), so as its
   words change only the cut-off point of the text moves, never its start (1.6, rule 3). The
   TopBar subtitle reads the same labels. The History shows each Session's own status; its
   `marks` prop goes.
8. **Do dots come from the set too?** Yes: the chip's and TopBar's `LiveDot` and attention icon
   read their mark from `STATUS`, and the Live badges lead with the same `LiveDot`.
9. **Where do tabular figures go?** **(call)** Everywhere, once: `body` sets `tabular-nums` in
   `index.css`'s base layer, `.markdown` sets Claude's prose back to proportional. Every changing
   number, today's and tomorrow's, is covered, and the six local classes go.
10. **What is muted?** **(call)** A reading with a denominator or unit: its value strong
    (`font-medium`, in the foreground or its meter level's colour), the rest muted: "**3** of 5
    done", "**84K** of 200K tokens", "5h **62%**". The percent sign belongs to the value. A count
    inside a sentence ("3 in the Idea queue") stays in its sentence's colour; it is words (4).
11. **Is that a component?** Yes, one small one, `Figure({ value, rest, unit })`, since #839's
    tiles need it; `ticketCount` and `childCountWords` return the parts.
12. **Tokens as 84,000 or 84K?** **(call)** `Intl.NumberFormat`'s compact notation, built in: a
    thousand tokens means nothing to the Owner, and the short form fits a phone's popover.
13. **And `FlowTabs`' More button?** `text-muted-foreground` in both Appearances.
14. **Monumental?** No. Every call is reversible in one PR, and none changes what a state means.
    The one the Owner will see is question 7: the sheet's Session row shows one badge where it
    showed up to three badges and a word.

## Overlap with the sibling tickets

- **#837:** its row recipe's leading status or trailing slot takes `StatusBadge` rather than its
  own; the Session row (also #837's group box) gets its trailing badge here.
- **#838:** shares `LEVEL_TEXT` and `meterNumber`; its readout uses `Figure`.
- **#839:** blocked by this; its tiles use `Figure`. **#840:** only the shared trailing slot.

## Plan

**Files (all under `web/src/`):** new `components/StatusBadge.tsx` (`STATUS`, `statusOf`,
`StatusBadge`) and `components/Figure.tsx`; `ui/badge.tsx`; the state sites (`SessionRow`,
`IdeaHistory`, `HomePage`, `RecoverPane`, `IdeaSessionStart`, `TerminalPage`, `IdeaChip`,
`TopBar`, `NeedsYou`, `LiveDot`, `FlowTabs`); the number sites (`Meter`, `ContextMeter`,
`PlanMeter`, `Progress`); the Design pages and `designLanguage.ts`; `attention.ts`, `turn.ts`,
`ending.ts`, `tickets.ts`, `children.ts`; `index.css`.

**Red tests first:**

- `test/status.test.ts` (new): `statusOf`'s ranking over state, ending, attention, finished and
  turn; each label starts with its glossary term; an Attention entry always has an icon.
- `test/design-specimen.test.ts`: the design language's Status table matches `STATUS` (label,
  colour role, mark), as the colour roles are checked; the specimen draws its badges from `STATUS`.
- `test/theme.test.ts`: `body` sets `tabular-nums`, `.markdown` sets proportional figures, and no
  component outside `index.css` names `tabular-nums`.
- `test/one-of-each.test.ts`: no Badge outside `StatusBadge.tsx` says a state's label; no
  `text-foreground/` alpha outside `ui/`.
- `test/tickets.test.ts`, `test/children.test.ts`: the value and rest parts.
- Phone e2e (`design-specimen-phone`, `home-needs-you-phone`): Home's Missing badge and the
  specimen's compute the same background; a Figure's value and rest differ in colour, both
  tabular. About 13 specs that read the Session row's words (`working-phone`, `attention-phone`,
  `finish-sessions-phone`, ...) read the one badge.

**GLOSSARY:** add **Running** (a Session alive in tmux, Working or Your turn); note under
**Finished** that a Session shows it in place of Working or Your turn.

**ADR:** the design language's own rule makes a change to it an ADR. One short ADR, "A state is a
filled Badge from one set, and every figure is tabular", unless the parent's ADR (0070) lands
first, in which case a section there.

**Docs:** design language 1.1 (Danger's row), new 1.8 Numbers, 1.7 (Missing's icon; the state
rows point to the Status table), 2.2 (Badge's row and the Status table), 3.2 (the Session row's
words), 4 (Numbers points to 1.8); the specimen's Badges and a Numbers section; Storyboards 2, 4
and 11 where they draw the Session row's badges and words; guide `check.md`; phone screenshots of
Home, an Idea sheet and a Session page, retaken by `docs-screenshots.spec.ts`.

**Net lines:** about −40 in `web/src` (−90: `SessionBadges`, `TurnWords`, four Badge variants, the
words in three files, six local classes, the specimen's hand-written badges; +50: the two new
files), with the docs about even.

**As built (deviations from this Plan):**

- `STATUS` and `statusOf` live in `web/src/status.ts`, not `StatusBadge.tsx`, so the unit tests
  and the non-component modules (`ending.ts`) read them; `StatusBadge.tsx` also exports
  `StatusMark`, the mark alone, which the chip, the TopBar, Home's Needs you and Waiting's notice
  use.
- The set has three more states, all neutral: Cleared (a Recover conversation its Session went
  on from) and Recover's Transcript missing and Transcript not known. Transcript missing was an
  attention badge; it asks nothing of the Owner soon (1.1). The glossary gains **Cleared**.
- A badge's dot rests, never ripples: Working moves on the chip and the TopBar, and the Design
  page keeps its one ambient loop (`decoration-phone`).
- `test/status.test.ts` checks that each label names its glossary term rather than starts with
  it ("Rang the bell", "No Session yet").
- The Missing comparison is in `warnings-attention-phone`, which already makes a Missing
  Workspace; the one-badge check is in `working-phone`. `one-of-each` also bars the attention
  variant outside `StatusBadge`.
- The Session row's context fill and the chip's context words stay level-coloured words: they
  have no denominator. The folder picker's Workspace name, a label, becomes an outline Badge.
- No ADR: ADR 0070 is not on `main` yet; the retro carries its line.
- Net lines in `web/src`: +76, not −40. The three new files are 127 lines, and a Figure at a call
  site is a few lines longer than the text it replaces.

## Amended: checked against the reference's real styles (18 Dec)

A read of the reference's own stylesheet, after the ticket was built, showed three patterns its
screenshots had hidden. The agent, standing in for the Owner as above, took the patterns and kept
k-factory's own values (Primer's hues, its 16 px on touch, its sizes):

1. **Two number treatments by role. (call)** A reading's value is data and takes the code face,
   with tabular figures: what `Figure` draws, a meter's percentage, a context reading, a chip's
   progress. A count in running text or a label keeps the text face. A Figure takes the size of
   the words around it, not the Code style's 13 px, since it is data, not code, and sits in 12 or
   14 px lines where 13 px would stand out; design language 1.2 gains a Data style. Why: a data
   value read in the code face is told apart from the words around it at a glance, and lines up
   down a column.
2. **A count that labels a heading is muted as a whole. (call)** A stop's count, a Flow tab's,
   Empty Flows' and a Progress fold's "3 of 5 done" are muted whole, and the fold's count is no
   longer a `Figure`; only a count that is content mutes its denominator alone. Why: beside a
   heading the name leads and the count is its caption; a strong value there competes with it.
3. **Each status has three forms. (call)** Its mark colour (the token, for dots, ticks and
   lines), a quiet pair for Badges and status icons, and for Danger the `destructive` fill of an
   action that destroys. `StatusBadge` draws the quiet pair: Live and Done take new `live` and
   `done` Badge variants whose fill is the hue at 14% over whatever the Badge sits on and whose
   words are the hue a fifth of the way to the foreground, deeper in light and lighter in dark,
   both a `color-mix` of the status token in Tailwind's theme, so no value is written by hand
   and a part in the other Appearance resolves its own. Attention keeps Primer's own wash and
   colour, already the theme's and shared with its notice (ticket 474). Neutral stays grey. Danger
   gets no pair, since no state is Danger (question 4) and a token with no caller is dead weight.
   Why: a filled grey badge with a coloured dot read as the same weight for every state; a tint
   says the state's role before its words are read. Each pair's words read at 4.5:1 on its tint
   over every text surface in both Appearances (`test/contrast.test.ts`).

Not monumental: each is reversible in one PR and none changes what a state means.

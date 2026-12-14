# UX philosophy

How k-factory is designed, from what it is for down to how it looks. Every spec and ticket that
touches the UI says which principles it meets, and the audit (`docs/research/ux-audit.md`) checks
each feature against them. They sit under `PRINCIPLES.md`: where they meet, the Owner's twelve win.

The principles follow Garrett's five planes, from abstract to concrete: **strategy** (who it is
for and why), **scope** (what it must do), **structure** (how its parts and flows fit together),
**skeleton** (how a screen is arranged) and **surface** (how it looks and reads). A lower plane
never overrides a higher one: a component is chosen because the job and the structure call for
it, never because it is already there.

`docs/design-language.md` is the concrete vocabulary that carries these principles: tokens,
components, patterns and voice. The sources behind every principle are in
`docs/research/ux-foundations.md`, `docs/research/ux-philosophy.md` and
`docs/research/design-languages.md`.

## Strategy: who it is for and why

**The Owner** is one person who steers autonomous Claude Code agents. Mostly on a phone, in short
visits between other things, often one-handed; sometimes at a desk for a long stretch. They know
the domain deeply and use k-factory every day.

**Their jobs**, most frequent first:

| Job       | What it means                                             | How often           | Cost of getting it wrong           |
| --------- | --------------------------------------------------------- | ------------------- | ---------------------------------- |
| Check     | Does anything need me? Is the work moving?                | Many times a day    | High: a stalled agent waits unseen |
| Answer    | Reply to a Session that is Waiting                        | Many times a day    | High: the agent sits idle          |
| Review    | See what an agent did, and whether it is good             | Several times a day | High: bad work moves on            |
| Steer     | Move an Idea to its next Stage, or start one              | Daily               | Medium: a Move back undoes it      |
| Capture   | Add an Idea before it is forgotten                        | Daily               | Medium: the thought is lost        |
| Intervene | Close a Session, redirect it, Carry on or rescue its work | Now and then        | Very high: work can be lost        |
| Configure | Tune Stages, Prompts, Routes and defaults                 | Rarely, at a desk   | Medium                             |

1. **Design for the visit.** A visit is short, interrupted and one-handed. Every screen answers
   "does anything need me?" before anything else, and the most frequent jobs (check, answer,
   review) take the fewest taps.
2. **The Owner steers; the agents work.** k-factory augments the Owner's judgement and automates
   the toil around it. It prepares each step (the Prompt typed, the folder open, the issue
   loaded) and leaves the decision to the Owner (ADR 0006). It never acts on the Owner's behalf
   beyond what a Stage is for.
3. **Calibrate trust; don't ask for it.** Show what each agent did, why and with what evidence
   (its conversation, Tickets, branch and PR), so the Owner can judge it. Never a confidence
   score, and never a claim of success the Owner can't check.
4. **Prominence follows the job.** How often a job comes up and what a mistake costs decide how
   prominent its controls are. A rare job moves one level down, never off the phone.

## Scope: what it must do

5. **The same capabilities at every size.** The phone is primary. A wider screen shows more at
   once, never more abilities, and a phone never loses one.
6. **Every state is designed.** First run, empty, loading, partly loaded, offline, failed,
   Waiting and finished each have their own content and a next step. A feature isn't done until
   each of its states is.
7. **The Owner can always intervene.** Wherever work is shown, closing its Session, redirecting it,
   carrying it on and rescuing it are within reach. A failure hands control back with a next
   step, never a dead end.
8. **Nothing the Owner typed is lost.** Not on a failed request, a reload, a dropped connection
   or a switch of device.
9. **Reversible over confirmed.** Make actions undoable where possible, and confirm only what
   can't be undone. A Move needs no confirmation: a Move back undoes it.

## Structure: how the parts fit together

10. **One model, everywhere.** A Workspace holds Ideas; an Idea moves through the Stages of a
    Flow; a Stage it reaches can open a Session for it. Screens follow that model, and `GLOSSARY.md` is the UI's vocabulary: one name
    and one icon per thing.
11. **Every place has an address.** Pages, sheets, tabs and views live in the URL. Back always
    undoes the last step of navigation, and any place can be linked, bookmarked or opened on
    another device.
12. **Short paths for frequent jobs.** Check takes no taps; answer and review take one or two
    from where the Owner lands; any common job takes at most three. The audit counts them.
13. **Two levels of detail at most.** The thing, then its detail. What is needed often is up
    front, and the path to the rest is obvious.
14. **Few modes, always visible.** Where a mode exists (the Reading or Terminal view, the
    keyboard up, Smart typing, a drag in progress), its state is on screen and leaving it is one
    tap.
15. **Pick up where you left off.** Each device remembers its last view of a place, a link opens
    the same place anywhere, and drafts outlive a reload.

## Skeleton: how a screen is arranged

16. **You are here.** Every page names where the Owner is (the Workspace, and the Idea, its Stage
    and Session where there is one) and offers one way up. The page title says the same.
17. **Status sits on the thing, and rolls up.** Whatever a Session needs shows on its chip, then
    on its Flow tab, its Workspace card, Home and the page title, so nothing has to be opened to
    find it.
18. **Interruption matches urgency.** Four levels: ambient (always on and quiet), glanceable (an
    icon or a count on the thing), a notice (in the page until resolved or dismissed) and
    blocking (only for a choice that must be made now or can't be undone). At most one page
    notice shows at a time; a failed action's error sits beside its control instead. Outside
    the app, nothing reaches the Owner: a push notification would travel off the tailnet, and
    nothing k-factory does leaves it (the Owner, Dec 14: a refusal, because nothing may leave the tailnet.).
19. **Designed for the thumb.** Frequent actions sit in the lower and middle of the screen.
    On a touch screen controls are 44 px (36 px with a mouse), never under 24 px, with the whole
    row as the target and space between targets.
20. **Direct manipulation, with a visible tap.** Dragging is the primary way to Move, and it
    shows what the drop will do before it happens. Every gesture also has a visible control, and
    no gesture is the only way to do something.
21. **Feedback within the response-time limits.** Under 0.1 s the result is the feedback; up to
    1 s, show the result at once (optimistically, where it can be rolled back); 1 to 10 s,
    progress where the result will appear; past 10 s, say what is happening and let the Owner
    leave.
22. **Recognition over recall.** Show the choices, the current Prompt, recent places and what
    each Route does, rather than asking the Owner to remember them.
23. **Fast for the expert, clear the first time.** Accelerators (keyboard shortcuts on a wide
    screen, drag) speed up an Owner who knows the app, and never replace the visible way.

## Surface: how it looks and reads

24. **Calm by default, colour with care.** Neutral while all is well. Status colour appears only
    when something needs the Owner or a value crosses a line; quiet marks (the live dot, a Flow's
    colour) always sit beside a name or a shape, so colour is never the only carrier. Decoration
    may add colour on surfaces, from the Decor role only, and never as a mark (ADR 0046, design
    language §3.12).
25. **Group by space before boxes.** Proximity groups first, then a shared region. The same job
    looks the same everywhere, and size and weight follow importance.
26. **One identity.** Primer's colours and density, Geist for the interface, Monaspace Neon for
    code and the terminal, and shadcn's components, in light and dark. `docs/design-language.md`
    is its only source.
27. **Every change moves smoothly.** The Owner's rule: every transition and movement has to be smooth, without exception. Nothing on screen jumps, snaps, shifts or flashes: not a page or view change, a sheet,
    a drag, a list change, a theme switch, loading or a reconnect. Motion explains a change, where a
    thing came from and where it went, or adds delight within §1.6's limits on decorative motion
    (ADR 0046). Under reduced motion it fades instead of moving, so nothing jumps there either.
    Design language §1.6 holds the rules and the checks.
28. **Plain words, calm voice.** Glossary words, verbs on buttons, sentence case, no blame. An
    error says what happened and what to do next.
29. **Accessible by construction, to WCAG 2.2 AA.** Contrast, labels, focus order, target size
    and screen-reader announcements are designed in, not checked afterwards.

## How a spec uses this

A spec that touches the UI states, for each feature: the job it serves, how often and in what
context, what a mistake costs, and the principles and design-language patterns that decide where
it lives and how it looks. An existing component is never the reason for a choice: the
decision guide at the head of the design language's §2 takes each control from its action and
the size of its set, as it is today and as it can grow (ADR 0047).

Every Intent the Owner sets out to get done has a designed way through, its Storyboard, before
its screens: the steps on a phone, one primary action in the first screen of each, one thread
from step to step, and a tap budget (ADR 0048, `docs/storyboards/`). A spec's UX section opens with
the Storyboard of each Intent it touches.

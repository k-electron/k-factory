# 47. The UI is chosen by what the Owner is trying to do

The Owner asked: "Do I want a list of 7 buttons or so when I'm starting an idea? Or do I want an
easily extensible drop down with a single button to select?", and then: "Don't downscope this to
dropdowns. This could be for all kinds of other sub optimal UI choices", for past and future
features alike. ADR 0028 says an existing component is never the reason for a choice, and ADR 0030
puts UX at every step, but neither said how to get from a job to a control. So an Idea in the Idea
queue offers one full-width Button per Flow, eight with the default Flows, where the job is one
choice and one action.

## Decision

Every UI choice starts from what the Owner is trying to do, and answers the same questions in
this order before any component is named. The design language's decision guide
(`docs/design-language.md` §2, "From intent to UI") turns the answers into a component and a
pattern.

1. **The intent.** Which job (ux-principles, the jobs table), and what the Owner is doing in it:
   going somewhere, looking, choosing, acting or entering text.
2. **The set.** How many options or actions there are, and whether the product fixes the set or
   it can grow: from the Owner's settings, from data, or as features arrive. A set that can grow
   is judged at three times its size today.
3. **Frequency and context.** Frequent jobs take the fewest taps and sit in the thumb's reach;
   rare ones go one level down, never off the phone (principles 4, 12, 19).
4. **The cost of a mistake.** What undoes happens at once; only what can't be undone is
   confirmed, and its control sits apart from the frequent ones (9).
5. **The phone.** The choice is checked on a phone first (PRINCIPLES.md 9): the place's own
   content and its primary action stay in the first screen, with the set at three times its size.

The rules that follow from them:

- **Buttons that differ only in what they act on are one action.** A choosing control picks the
  object and one Button does the verb. Two or three options in a fixed set may show as Buttons;
  a fourth, or a set that can grow, gets a Select, and past about ten a Combobox.
- **A control fits its set as it grows.** It is picked for the set's largest likely size, not
  today's count.
- **One primary action per view, never hidden:** not in a menu, not below the first screen on a
  phone, not only behind a gesture. Beside it at most two other actions show; more go under More.
- **Group by job, order by use:** what belongs to one decision sits together under one label,
  the most frequent first and in the thumb's reach, and what destroys apart at the foot (25, 19).
- **The pattern follows the intent:** a place is a page, one thing's detail a sheet, something
  small and new a Dialog, an edit to what exists happens inline, the detail behind a value a
  Popover, and only what can't be undone an AlertDialog (§2.1).
- **No step that decides nothing:** no picker with one option, no confirmation of what undoes, no
  Dialog to edit one field.

The check runs at every step of ADR 0030, as `docs/agents/ux.md` ("UI choice") sets out: the grill
records each control's intent and set, the spec's UX section gives the guide's row for it, the
ticket names that row, review blocks on a choice the guide rejects, and the retro asks whether a
control was chosen from what was on screen rather than from the intent.

## Considered Options

- **A rule about dropdowns only.** The Owner ruled it out. The same mistake shows up as tabs that
  outgrow the screen, a Dialog to edit one field or a primary action in a menu.
- **Show every option as a Button.** Recognition over recall (22) favours visible choices, and
  for two or three fixed options they stay visible. Past that, a row pushes the Idea's own content
  off a phone (eight full-width Buttons at the 44 px target and their gaps take 408 px), makes
  every option look like the primary action, and needs one more Button for each new Flow.
- **A cap on Buttons alone.** It catches the symptom and misses the cause: a fixed set of three
  is fine as Buttons, and a set of two that can grow isn't.
- **Leave it to review.** Review finds it once it is built; the Owner asked for features to be in
  line from inception (ADR 0030).

## Consequences

- Shipped screens are checked against the guide by the UX audit, and fixes go through `ux-audit`
  tickets. This ADR changes no code.
- shadcn's Command is now used, inside a Combobox only (§2.1, §2.3). HoverCard and ContextMenu
  stay unused.
- A Select hides its options until tapped, so the trigger always shows the current choice and
  opens on the most likely one, which keeps the common case at one tap.

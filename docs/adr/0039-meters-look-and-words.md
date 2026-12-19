# 39. How the meters look, what plan usage says, and the Limited notice

Amended by ticket 839: on Home, plan usage is a tile under Needs you, whose whole Card opens the same detail and whose line says what the reading means at the pace so far; Home's TopBar has no plan meter. The Workspace TopBar keeps its MeterPopover.

The Owner, Dec 10: context meters and usage meters should be plainly visible everywhere they are relevant to the context, and for the lines, context turns amber at 15% and red at 25% and usage steps up at 75% and again at 90% (spec 165). ADR 0037 decided where the numbers come from; this decides how they show. Tickets 167 and 168 added a component, words, an exception to the icon rule and a notice, which the design language now carries.

## Decision

- **MeterPopover.** A meter in a TopBar is its icon, a `Meter` (hand-built, drawn as shadcn's Progress, `role="meter"`) and its number, as one tap target at the pointer's size. A tap opens its detail in a Popover (design language §2.1: by tap, never by hover). Context fill and plan usage share it and differ only in their lines and words.
- **Plan usage's words.** Neutral below 75%; from 75% the attention colour and "Nearing the limit"; from 90% the destructive colour and "Limit soon". The words say what it asks of the Owner, as context fill's "Filling up" and "Start fresh soon" do, and show beside the number wherever the meter has room.
- **The compact plan meter.** On a Session's TopBar, from 75%, plan usage sits beside context fill as its icon and number only ("80%"), so the Idea's name keeps its room on a phone. This is the one meter that shows without a word, a stated exception to §1.7's rule that only Up, Close, Add, Settings, Workspace settings and More go without one. It stays clear because its `ChartNoAxesColumn` means only plan usage, its colour carries the level, the Meter and its words are in its accessible name, and a tap opens the detail with both windows named in full. Below 75% it doesn't show there, and the context meter's popover carries the plan.
- **The Limited notice.** When a Session stops on the rate limit, a page notice says "Limited until 14:20" (or "Limited", when no reading said when). It is in the attention colour, not the destructive one, and `role="status"`, since work waits rather than fails. It floats under the TopBar over the content, so nothing shifts (§1.6 rule 3), slides in at `open` and fades at `close`. It has no ×: it goes by itself once the reset time passes, or, with no reset known, once a newer reading comes.

## Considered Options

- **A word on the Session's TopBar too ("Week 80%").** Beside context fill it pushes the Idea's name off a phone's TopBar. The detail is a tap away, so the short form loses nothing.
- **The destructive colour for Limited.** Nothing has failed and nothing the Owner did caused it; red would read as an error and compete with real failures.
- **A dismissible Limited notice.** It describes a lasting state with a known end; dismissing it would hide why a Session won't go on.
- **A native `<meter>`.** iOS Safari won't take shadcn's look, and its colours follow the browser's own optimum rules, not the lines.

## Consequences

- §1.7 names the compact plan meter as its exception, and §2.2 and §3.2 describe MeterPopover, the words and the notice.
- A new meter reuses MeterPopover and passes its own lines and words; a second icon-only meter would need its own decision.

# Retro: ticket 288, the Storyboards for Configure (this PR)

**Went well**

- Walking the real app at 390 px in light and dark before writing a line turned guesses into
  numbers: Appearance 2,180 px down Settings, Delete Workspace 2,220 px down its sheet, a Route's
  target a Select of 15, Home's TopBar action 32 px tall on touch. Each gap names what was seen.
- Designing from the Intent rather than the screen found two places no audit ticket covered:
  Workspace settings shows every Stage's options to say what one Workspace overrides (#357), and
  Settings mixes the Pipeline with this Device's Appearance on one scroll (#359).
- The thread was easy to name for every Intent (a folder's name, a Workspace's name, a Stage's
  name, the k-factory tab), and it showed where a sheet's title didn't carry it.

**Went badly**

- Three Storyboards' budgets grow where the design trades a scroll for a tap (a first Override,
  the k-factory tab). The template counts taps, not scrolls, so a design that removes three screens
  of scrolling reads as worse. The Storyboards say why at each.
- The outside review was a separate pass by the builder from a fresh read, as briefed, not a
  sub-agent with a fresh context, which `docs/agents/ux.md` asks for. Its misses were real (Back
  didn't close the New Workspace Dialog; a tab change was said to replace the address against
  §3.1; `decor-leave` named for a card that should glide), but a builder can't unsee its intent.

**What review found**

- Standards: no hard violations. "Mac" shows only where a Storyboard quotes the app as built,
  which its gap sends to #184. Spec: the ticket says no file outside the Storyboards changes, and
  this retro is one; kept, since every merge carries its retro (`docs/retros/README.md`). #186's
  shortcut list in Settings has no step here yet, so it gained no line.
- Outside review: the three misses above, fixed in the Storyboards and in #358 and #359; two
  answered in place (an editing sheet's primary action is its first field, not a default Button;
  a rare Intent's action on Home is a ghost icon, not Home's default).

**UX drift:** none in the app; docs only. The way through drifted in one place on purpose: a
first Override and the Appearance each take a tap more, for no scrolling, as each Storyboard says.

**Did the docs drift?** No docs: Storyboards are records for whoever builds k-factory, and
nothing the Owner sees changes. The branch and worktree go with the merge.

**Change**

- The template's budget gains a column for scrolling (screens past the first) beside taps, so a
  Storyboard that trades one for the other shows both. Proposed for the next change to the
  template.

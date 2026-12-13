# Retro: ticket 288, the Storyboards for Configure (this PR)

**Went well**

- Walking the real app at 390 px in light and dark before writing a line turned guesses into
  numbers: Appearance 2,180 px down Settings, Delete Workspace 2,220 px down its sheet, a Route's
  target a Select of 14, Home's TopBar action 32 px tall on touch. Each gap names what was seen.
- Designing from the Intent rather than the screen found two places no audit ticket covered:
  Workspace settings shows every Stage's options to say what one Workspace overrides (#357), and
  Settings mixes the Pipeline with this Device's Appearance on one scroll (#359).
- The thread was easy to name for every Intent (a folder's name, a Workspace's name, a Stage's
  name, the k-factory tab), and it showed where a sheet's title didn't carry it.
- The create-action clash triage flagged (#175 and §3.8 under the list, Storyboard 14 in the
  TopBar) settled from the Intent's own fields: rare and two-handed, so principle 19 doesn't
  claim it, while ADR 0048's first-screen rule does. The tickets that build it (#175, #260) now
  say so, and #260 carries §3.8 and Storyboard 1 along.

**Went badly**

- The first agent was interrupted after its commit, before review, push or PR. Its tables had
  never been through `biome check`, which formats Markdown and fails lint, so a push would have
  failed the hook. Format before committing a docs-only change too.
- Three Storyboards' budgets grow where the design trades a scroll for a tap (a first Override,
  the k-factory tab). The template counts taps, not scrolls, so a design that removes three screens
  of scrolling reads as worse. The Storyboards say why at each.
- The outside review was a separate pass by the builder from a fresh read, as briefed, not a
  sub-agent with a fresh context, which `docs/agents/ux.md` asks for. Two passes ran (one per
  session); each found misses the other hadn't, which says how much a builder can't unsee.

**What review found**

- Standards: tables not in biome's layout (fixed); "theme" and "this repo" where the glossary
  says Appearance and Workspace (fixed). "Mac" shows only where a Storyboard quotes the app as
  built, which its gap sends to #184.
- Spec: two moves named no §1.6 rule (fixed); Storyboard 14's Home left out Storyboard 1's
  Needs-you rows (fixed); a Route's target was counted 15, measured 14 (fixed, and in #360). The
  ticket says no file outside the Storyboards changes, and this retro is one; kept, since every
  merge carries its retro (`docs/retros/README.md`). #186's shortcut list in Settings has no step
  here yet, so it gained no line; #177 gained one, as Home is step 1 of three of these Intents.
- Outside review, first pass: Back didn't close the New Workspace Dialog; a tab change was said
  to replace the address against §3.1; `decor-leave` named for a card that should glide. Second
  pass: Place in the Pipeline drawn as a Select of a set past ten (now a Combobox, and in #264 and
  #360); `Add Stage` the Pipeline tab's default though the tab is for going into a Stage (now
  outline, in #359); Storyboard 17's thread named a link the notice doesn't have; Storyboard 14's
  as built said two defaults show where the notice covers one. All fixed; two answered in place
  (an editing sheet's primary action is its first field, not a default Button; a rare Intent's
  action on Home is a ghost icon, not Home's default).

**UX drift:** none in the app; docs only. The way through drifted in one place on purpose: a
first Override and the Appearance each take a tap more, for no scrolling, as each Storyboard says.

**Did the docs drift?** No docs: Storyboards are records for whoever builds k-factory, and
nothing the Owner sees changes. §3.8's create line and Storyboard 1's step 1 now disagree with
Storyboard 14 until #260 lands, which carries them. The branch and worktree go with the merge.

**Change**

- The template's budget gains a column for scrolling (screens past the first) beside taps, so a
  Storyboard that trades one for the other shows both. Proposed for the next change to the
  template.

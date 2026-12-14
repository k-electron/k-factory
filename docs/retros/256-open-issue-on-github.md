# Retro: ticket 256, open an Idea's Issue on GitHub in one tap from its sheet (this PR)

**Went well**

- Storyboard 5 had drawn the row, so this went direct: an Issue row first under On GitHub,
  `Issue #41` over its title, opening the Issue in a new tab like the branch and PR rows, and
  a ghost `Change` that opens the field focused in its place.
- The address needed no new GitHub call: each read of a Workspace's Issues already carries
  their web addresses, so the Workspace keeps its Issues page (migration 26), and the sheet
  links `#41`, `owner/repo#41` or a pasted link from it. Anything else gets no link rather
  than a wrong one.

**Went badly**

- The first cut put On GitHub above a queued Idea's Start, which pushed Start Grill down;
  Storyboard 7 draws the Issue under a queued Idea's fields, so it sits there now, unless a PR
  already closes the Issue, when the evidence leads (Storyboard 5).
- Seven older specs typed into the Issue field directly, or counted On GitHub as absent with no
  PR; each now opens Change first or checks the Issue's row.
- The field closes on leaving it only once a new Issue saves, so a failed save keeps it open
  with its Callout. That needed `SavedTextField` to say when it was left with nothing to save.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the Issue row reuses On GitHub's `LinkRow` (a `detail` line and an `action` slot
  added, not a second row type); the Issue's sync notes moved with the field into
  `OnGitHub.tsx`; the Workspace's new value rides on `WorkspaceSync`, as its other read state
  does; the migration has its undo.
- Spec: the row's link opens the Issue in a new tab and its name says it opens on GitHub;
  Change reveals the field and a new number saved on blur moves the link; with no Issue, why
  and the field show. Screenshots before and after: the four docs screenshots, and demo 123.

**Findings that affect real use:** none new. Until a Workspace's first read finds an Issue, a
`#41` has no link and the field shows, which lasts one sync.

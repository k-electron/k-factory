# 44. Settings lists the Stages, and each edit saves on its own

Configuring is the Owner's rarest job, mostly at a desk with long Prompts (ux-principles, the jobs table). Settings showed every Stage expanded as a Card, saved a Stage with a Save button while its Routes saved as they changed, and chose a Session policy with Tabs (ticket 181, spec #169).

## Decision

- **Stages are a list of rows** (name, Session policy, model), each a link to `/settings/stages/:stage`, the address of that Stage's editor in a sheet over the list (principles 11 and 13, design language 3.1). Moving a Stage up or down and removing it are in its editor, with words on the buttons, so the list stays one target per row.
- **A sheet with an address closes back.** Opened from the list, its entry carries `{from: "settings"}`, and its Close goes back through history, so Close and the phone's Back agree and history doesn't grow. Opened from a link, Close replaces its entry with the list. `closeTo` in `web/src/route.ts` does both; #173 can use it for the Idea sheet and Workspace settings.
- **Every edit saves on its own** (design language 3.5): text when the field is left (a one-line field on Enter too), choices as they change, shown at once and put back if the save fails. A field keeps what is being typed when the Stage changes under it. Each save sends only what changed, and the server merges it.
- **The Session policy is a RadioGroup** with a line for each option (2.3), the chosen one drawn as Selected (1.1). The Idea sheet's choice of how to open a Session uses the same field, since it is the same job (principle 25).
- **Sections are a heading and space**, not Cards (25, 2.4).

## Considered Options

- **Keep every Stage expanded, without Save.** Fourteen Stages with Prompts, Routes and options make one very long page on a phone, against two levels of detail (13).
- **A page per Stage.** A Stage's editor is the detail of one thing over its list, which is what a sheet is for (2.1).
- **Move and Remove as icon buttons in each row.** An icon alone isn't allowed for them (1.7), and words beside every row would crowd a list the Owner mostly reads.

## Consequences

- No Save button is left in Settings. As before, a change reaches only Sessions opened afterwards; running ones keep what they started with (VISION.md).
- Text typed but never left isn't kept through a reload yet; a device draft for these fields (3.5) is left for later.

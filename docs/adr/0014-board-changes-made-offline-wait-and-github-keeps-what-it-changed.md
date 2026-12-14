# 14. Board changes made offline wait, and GitHub keeps what it changed meanwhile

Amended by ADR 0060: the note offers Keep GitHub's and Use mine in place of Dismiss (#363).

ADR 0012 writes each board change to its Issue behind the answer, and a write that fails is only logged. ADR 0013 reads GitHub back. When the Host can't reach GitHub, a Move or an edit on the phone has to be kept and reach GitHub later, without undoing what an agent wrote to the Issue meanwhile (#89).

## Considered Options

- **A queue of failed writes, retried in order.** Dropped: it keeps a second record of what the board wants, which can disagree with the Idea, and replaying an old write could overwrite a newer GitHub change.
- **The board wins on catch-up.** Dropped: an agent that wrote the spec into the Issue's body while the phone was offline would lose it to a notes edit, and the Issue is the record (#81).
- **Ask the Owner which to keep, field by field.** Dropped for now: it stops the board on a question the Owner can answer later. The board's text is kept on the Idea instead, so nothing is lost.

## Decision (#89)

- The Idea is the only record of what the board wants. An Idea is **Not synced yet** while a field differs from what the board last read or wrote of its Issue (ADR 0013): its title, its notes as the body, or its place, meaning its Stage's label and whether it is open. A place the board leaves alone, an unknown `stage:` label or more than one, doesn't count.
- A sync first reconciles what GitHub changed (ADR 0013), then writes each field still Not synced yet. A write that reached GitHub is followed by a sync; one that failed waits for the next sync, so a failing write doesn't loop.
- When GitHub and the board both changed a field to different values, GitHub's value is kept and the Idea notes the board's edit as **not applied**: the field, and the board's text (or, for its place, where the board had it). The note stays until the Owner dismisses it, and a later overruled edit to the same field replaces it.
- A deleted Idea's Issue waits too (ticket 332): it is kept as retired in the database until GitHub has closed it as not planned, reads pass over it, and each sync tries the close again, so neither a delete made offline nor a restart before the close brings the Idea back.
- The chip shows a cloud-upload icon and is described as Not synced yet; an overruled edit shows the warning icon, and the sheet says what wasn't applied and why, with Dismiss.

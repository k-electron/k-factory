# 33. Recover is a pane in the Idea sheet

Recover (#152, ADR 0026) needed a place. It belongs to one Idea, it is rare, and the Owner reaches it when a Session is gone and Carry on can't help.

## Decision

Recover opens from the foot of the Idea sheet, beside Delete, and takes the sheet's place: a pane with an Up arrow back to the Idea's details, never a second sheet on top (§2.1, sheets are never stacked). It lists the Idea's conversations, newest first, each with **Carry on** (in a new Session at the Idea's Stage), and the Workspace folder's uncommitted files with **Save to a branch**. Either can come first. Its address is `/w/:id/i/:idea/recover`, which #173 makes real along with the Idea sheet's own address.

## Considered Options

- **A page of its own.** It would leave the board, and Recover is about one Idea whose sheet is already open.
- **A dialog over the sheet.** Two layers stacked on a phone, against §2.1.
- **Carry on's Alert on the Session page.** That page goes away with the Session; Recover is for when there is no Session left to open.

## Consequences

- The Idea sheet gains one rare action at its foot, with its own icon (`LifeBuoy`, §1.7).
- Until #173, the phone's Back closes the whole sheet from Recover; the Up arrow goes back to the details.

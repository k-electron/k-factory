# 33. Recover is a pane in the Idea sheet

Amended by ticket 267: Carry on moves from each conversation's row to the conversation's own page, and the addresses are real on the board.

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

## Amendment (ticket 267)

The Owner picks which conversation to carry on in only once they can tell them apart. Each row
now says how its conversation ended (Running, Cleared, Exited, Stopped or Closed) and how its last
reply began, and opens that conversation, read only, in the Reading view's layout on a page of its
own, `/w/:id/i/:idea/recover/:conversation`: a conversation is too long for a third level in the
sheet (principle 13), and reading one is the same job as on a Session's page (25). Carry on sits at
that page's foot, the view's one primary action, rather than on every row: Buttons that differ only
in what they act on are one action, and conversations are a set that grows (ADR 0047). On the board
the Idea sheet and this pane have their addresses, so the phone's Back from Recover returns to the
Idea's details and Back again closes the sheet, as the pane's arrow and the sheet's Close do.
Beside a wide screen's terminal, whose address is the Session's, they stay the panel's own until
#173.

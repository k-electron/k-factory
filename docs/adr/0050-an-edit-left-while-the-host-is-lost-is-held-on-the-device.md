# 50. An edit left while the Host is lost is held on the Device, and the held edit wins

ADR 0041 made actions that need the Host wait for it while it can't be reached, and held the text of a Stage's fields until it was back. Every other field that saves on its own (an Idea's title, notes and Issue, a Workspace's name, a Route's name, a Flow's line) still saved on blur and failed with a Callout, and a Workspace's Overrides, choices saved as they change, failed the same way. Ticket 226 decides what happens to such an edit, and to one another Device made meanwhile.

## Decision

- **The intent.** The Owner is entering text (Capture or Configure), often on a phone whose link to the Host comes and goes. What matters is that nothing typed is lost and nothing claims to be saved when it isn't.
- **Held, not sent.** Leaving a field that saves on its own while the Host notice shows holds its text rather than sending it to fail. The field stays live for typing, keeps the held text, and says "Waits for the Host" at the end of its label's row (design language 3.3). A Route's name, whose row has no room, says it at the end of the Routes legend's row.
- **On the Device.** A held edit is kept in this Device's storage (`web/src/heldEdits.ts`, `k-factory.held-edits`), not in the field, so closing the sheet or losing the page keeps it (3.5: a draft stays until it is saved). It goes once it is saved, or once what it belongs to is gone (3.9).
- **Saved once the Host answers,** by the app, whatever page is open: each held edit once, as soon as the Host is back and the state has loaded. A save that fails then keeps the text held and shows its Callout at the field, as any failed save does (3.10).
- **The held edit wins.** If another Device saved the same field meanwhile, the held edit is saved over it. Both are the Owner's own; the held one is the latest this Device knows of, and the field has shown it as waiting to be saved all along, so saving anything else would break what the page said it would do (principle 21). It is ADR 0041's last edit wins, carried to every field.
- **Choices wait instead.** A Workspace's Overrides are choices saved as they change, like a Stage's Launch options: they are off while the Host is lost (ADR 0041), since a choice is one tap to make again and a held choice would show a value the Host doesn't have.

## Considered Options

- **The Host's value wins, as GitHub wins in the sync (#89).** The sync's rule settles an edit on the board against one on GitHub, where others may write and the board's copy is the stale one. Here both edits are the Owner's, and this Device can't see the other's until the Host answers; keeping the Host's would quietly drop what the Owner just watched the page promise to save, and would need a note to show the overruled text, for an overlap that needs two Devices editing one field during one outage.
- **Holding in the field only**, as ADR 0041 first did for a Stage's text. Closing the sheet, or a phone dropping the page, loses the edit without a word.
- **Keeping the Callout** (the ticket's interim answer). Accurate, but it asks the Owner to come back and save again what the page could save by itself.

## Consequences

- `SavedTextField` and its hook `useSavedText` are how every field that saves text on its own is built; each names the text it edits (`SavedText`), which also says how it saves.
- An edit made on two Devices during one outage keeps the one saved last.

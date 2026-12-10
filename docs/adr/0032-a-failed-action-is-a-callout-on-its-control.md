# 32. A failed action is a Callout on its control

The Owner asked whether failed-action messages should clearly read as situational, not part of the standard UI (#203). #170 showed them as an Alert in the page's flow under the control: a white bordered box with red text that read like one more field, and that pushed the page down when it appeared, against §1.6 rule 3.

## Decision

Feedback comes in two kinds (design language §3.10). **Situational feedback**, about an action just taken, is a Callout: a Popover the app opens, anchored to the control, in the destructive tint with an icon, a pointer and an ×. It overlays the page and closes on a working retry, an edit to its field, × or Escape. **Page notices**, about a lasting state, stay flat bands under the TopBar.

## Considered Options

- **Keep the in-flow Alert and restyle it.** Restyling alone fixes the look but not the push. Space reserved under every field would leave a gap on every form for something rare.
- **A hand-built absolute box.** It would rebuild the Popover's placement, flipping near an edge and motion tokens; shadcn comes first (PRINCIPLES.md 11).
- **A toast.** Toasts are not used (§2.2): the reason belongs at the control, and a toast that times out can be missed.

## Consequences

- ErrorAlert leaves the language and the code (#205).
- A Callout can cover what is under it for a moment. It is dismissible, and the field it is about stays visible because it opens beside that field.

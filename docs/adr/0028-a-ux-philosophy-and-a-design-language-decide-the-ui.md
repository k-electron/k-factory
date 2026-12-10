# 28. A UX philosophy and a design language decide the UI

The Owner asked for a UX design philosophy covering all of UX, a design "language" with when to use which shadcn component, and an audit that starts from each feature's intent rather than from the component it uses today (#162, #169).

## Decision

- `docs/ux-principles.md` is the philosophy: 29 principles across Garrett's five planes, starting from the Owner and their jobs ranked by frequency and cost.
- `docs/design-language.md` is the vocabulary: foundations (tokens), a shadcn selection guide, patterns and voice. A change to it is an ADR and an edit there, in the same PR.
- Every spec that touches the UI states each feature's job, frequency, context and cost of a mistake, then the principles and patterns that place it. An existing component is never the reason for a choice.
- The build's own calls inside them: edits save on their own and Save buttons are only for creating; a Move that opens a Session takes the Owner to it from anywhere; touch sizes and the terminal's key rows follow the pointer, not the width; a phone's sheet is a bottom Drawer that swipes closed; done things take Primer's done colour, so green means running only; no toasts, hover cards or context menus.

## Considered Options

- **Principles only, about status and feedback.** The first draft. The Owner found it too narrow.
- **Codify what ships as the language.** It would make today's accidents rules; the audit found several.
- **Adopt Primer's or Material's language whole.** Both target many products and many teams; k-factory needs their foundations, not their scale.

## Consequences

- `docs/research/ux-audit.md` lists the gaps, each with a ticket under #169.
- Reviews check UI changes against both documents, as they check code against the coding standards.

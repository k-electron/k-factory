# Retro: issue 185, drafts and opened Done outlive a reload (PR #228)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- An Idea title typed and not added, and Done opened on a line, are kept on the Device through
  `deviceStorage.ts` (design language 3.9), and go when their Workspace or Flow goes.
- Red first: the phone specs failed with an empty field and a hidden finished Idea, then passed.

**Went badly**

- New comments used "board", a GLOSSARY _Avoid_ word for Pipeline; kept because the code
  around it already did.

**UX drift:** none recorded.

**Did the docs drift?** No; the design language already set the rules.

**Change**

- When a GLOSSARY _Avoid_ word is already in the code, file its clean-up rather than spread it.

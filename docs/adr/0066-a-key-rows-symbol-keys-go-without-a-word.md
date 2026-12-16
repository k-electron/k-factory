# 66. A key row's symbol keys go without a word

Design language 1.7 lets only a few controls show an icon alone. The Terminal view's key rows
already broke that rule: the arrows, Enter and Paste show a symbol, as a keyboard does, with the
key's name as the accessible name. Ticket 731 adds one more, Close keyboard, from the Owner's
own run-in with the same key in k-bench (its issues 55 and 282).

## Considered Options

- **A word on each key ("Close", "Paste", "Enter").** Dropped: the typing keys share one row of a
  390 px phone, ten to a row, about 35 px each; a word doesn't fit, and a keyboard's keys are read
  by their symbol.
- **Leave the keys as they are, outside the rule.** Dropped: a rule the screens don't follow
  stops being read.
- **Name the key rows' symbol keys in 1.7.** Chosen.

## Decision (#731)

- 1.7 allows an icon alone for the keys of the Terminal view's key rows that a keyboard draws as
  a symbol (the arrows, Enter, Paste, Close keyboard), each with its key's name as its
  accessible name.
- Close keyboard is `ChevronDown`, the mark a phone keyboard uses for the same key. Select and
  Combobox show `ChevronDown` too, but as part of their trigger beside its words, never alone, so
  on its own it means only Close keyboard.

## Consequences

- A new symbol key joins this list in 1.7's icon table; any other control still carries a word.

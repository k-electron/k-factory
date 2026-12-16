# 683: a section's rise that starts late runs out

## Went well

- With the sheet's early rest fixed (#703), the next iPhone run named the rest of #683: two of the Idea sheet's rises were cancelled before their first frame, as the sheet's opening time ran out.
- A unit test with a fake late entrance gave a Red without WebKit.

## Went badly

- The opening time was a fixed sum counted from the first frame. That fails exactly where a busy phone starts a sheet's entrances later than its first frame.

## What review found (two passes)

- Standards: the wait is on the entrances themselves, by name, finite ones only, so a looping decoration never holds it open.
- Spec: an entrance still runs on first draw only (rule 11); a re-render after it has run starts none.

## Findings that affect real use

- On a busy iPhone, a section of the Idea sheet could appear with a jump instead of rising in. Fixed.

## Did the UX drift?

- No.

## Did the docs drift?

- No.

## Change

- None.

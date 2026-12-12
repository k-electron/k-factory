# Retro: ticket #295, a broken docs link, a missing image or private text fails `pnpm check` (this PR)

**Went well**

- Both checks are source scans like `test/theme.test.ts`, each with planted cases first, so each rule was seen failing with its file and line before it passed on `main`.
- The planted private strings are put together at run time, so the test that scans every tracked file needs no exemption for itself.
- Main was nearly clean: one example tailnet name in a comment, now the placeholder.

**Went badly**

- Review found the personal-path rule taking a sentence's full stop after `/Users/owner` as part of the name, so the docs' own placeholder would have failed wherever a sentence ended on it. A planted case now ends on punctuation.
- No pattern can catch a person's name without the repo naming it, so the retros README's use of the Owner's first name was found by reading, not by the check.

**UX drift:** none; no UI change.

**Change**

- A new placeholder (an example email, host or account) goes into the `ALLOWED` list in `test/public-text.test.ts` in the same PR that first writes it, so review sees it.

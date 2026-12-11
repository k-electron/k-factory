# Retro: #153, `k-factory recover` (PR #213)

**Went well**

- Built on #152's rows, so the CLI and the Recover screen read the same conversations.
- The review found that the printed save command assumed `k-factory` on PATH and that advisor off was dropped from the carry-on command; both fixed with Red tests that compare the exact command line.

**Went badly**

- The first doc used words the glossary avoids ("lost", "down", "kill", "Mac"). The glossary was open; it wasn't checked until review.
- No test covers `scripts/cli.ts`'s own wiring, because the CLI's config is fixed to the installed instance.

**UX drift:** no. The docs follow the glossary now.

**Change**

- Read GLOSSARY.md's _Avoid_ lists before writing any Owner-facing text, docs included.

This retro is in the first PR after the merge it covers.

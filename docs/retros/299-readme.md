# Retro: ticket 299, a public README (this PR)

**Went well**

- The README's promises are checked against what it repeats: its line against package.json's
  description, its commands against `docs/setup.md`, and its pictures in both appearances.
  The Red commit was those checks failing on the old README.
- The two new dark pictures are one word each in the screenshot spec's scene list.

**Went badly**

- The ticket's outline says `pnpm ci:local` gates each PR, which ADR 0051 replaced: GitHub CI
  now gates each pull request. The README says what is true today.

**What review found:** nothing that changes the page; each claim was checked against the doc
it summarises, and the hosts are placeholders.

**UX drift:** none; no screen changes.

**Did the docs drift?** No: the getting-started check fails when `docs/setup.md`'s commands
change and the README's don't.

**Change**

- When a page repeats another, check the repeat in a test, so the two can't drift apart.

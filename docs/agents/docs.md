# Docs at every step

How the skills keep the docs current with the code (ADR 0049), as `docs/agents/ux.md` does for
UX (ADR 0030). The Owner: they must be kept current alongside development, not updated afterwards as a separate exercise.

**The rule:** a change that alters what a reader of the docs would see or do ships its docs in
the same PR. No ticket or PR exists only to bring the docs up to date with another.

## What it covers

- `README.md`: the front page, in this order: what k-factory is, getting started, a closer look
  (the walkthroughs, what it does, how it works), working on this repo, then status, feedback,
  acknowledgements and the licence.
- `docs/guide/`: the user guide, one page per Job of `docs/ux-principles.md`, from the PR that
  adds each page.
- `docs/setup.md` and `docs/recovery.md`: the commands the Owner runs on the Host.
- `CONTRIBUTING.md`: what a contributor runs, the `pnpm` scripts among it.
- `docs/screenshots/`: the pictures the pages show.
- `docs/walkthroughs/`: the README's walkthroughs, phone and desktop (`pnpm docs:walkthroughs`).

A change covers them when it alters anything the Owner sees or does in the app (a control, a
page, a word, a default Stage or Prompt), any command in setup.md or recovery.md, any host
dependency, requirement or install step, or anything a contributor runs.

**"No docs"** is allowed when nothing a reader sees or does changes (a refactor, a test, an
internal fix), and it always says why, in one line: "no docs: the Stage picker looks and acts
the same".

## Grill (`/grill-with-docs`)

The grill names the docs the change touches: the README's section, the guide's pages, setup or
recovery, the screenshots, CONTRIBUTING. A change that touches none says "no docs" and why.

## Spec (`/to-spec`)

Every spec has a **Docs** section: each page and screenshot that changes, and the words for
anything new, in the glossary's terms. A spec with nothing to say has the section anyway, with
"no docs" and why.

A spec written before ADR 0049 gets its Docs section before its next ticket starts.

## Tickets (`/to-tickets`)

Each ticket's acceptance criteria name its docs changes (the page and what it now says, the
screenshot made again), or say "no docs" and why. No ticket exists only to update the docs for
another ticket: the docs land with the change.

## PR

The body's Evidence carries a **Docs** line: the pages changed, the screenshots made again, or
"none" and why. `.github/pull_request_template.md` carries the same line for anyone opening a PR
on GitHub.

## Code review (`/code-review`)

The Standards reviewer reads this file beside CONTRIBUTING.md. A change the rule covers that
arrives without its docs, or docs the change has made untrue, is a hard violation and blocks the
merge until the docs change in the same PR. The Spec reviewer checks the spec's Docs section and
the ticket's docs criteria like any other requirement.

## Checks

What a machine can check runs in `pnpm check` and `pnpm check:all`, so on every push and in the
merge gate (ADR 0051), and review is left with whether the words are true:

- `test/docs-links.test.ts`: every relative link, `#anchor` and image in the README,
  `docs/guide/` and `docs/*.md` resolves.
- `test/public-text.test.ts`: no tracked text names a real email, tailnet host or personal path.
  A new placeholder joins its allowed list in the PR that first writes it.
- `test/docs-rule.test.ts`: this file's wiring: a section per step, the pointers to it and the PR
  template's Docs line.

- `test/docs-screenshots.test.ts`: every picture in `docs/screenshots/` is shown by a page and
  under 200 KB.
- `e2e/docs-screenshots.spec.ts`, in `pnpm test:e2e`: each picture is a visual baseline of
  its scene on a phone or a desktop, a guide picture with its feature in a spotlight, made from seeded placeholder data and taken at rest, once every animation that ends
  has ended by itself (ticket 664), so a change that alters a pictured screen fails
  with a diff image until `pnpm docs:screenshots` makes the picture again in the same PR. It
  compares on Linux only.

A heuristic such as "the UI changed but the docs didn't" is not a check: most UI changes need no
new words.

## Merge

The merge and its clearing up are one step. The Owner: branch and worktree cleanup should also become a standard task done alongside each change, not later. GitHub deletes a merged PR's head branch itself (the repo's
delete-on-merge setting is on), so with the merge the local branch is deleted and its worktree
removed, and any issue the PR closes that GitHub didn't close is closed. None of it waits for a
later sweep.

## Retro

Each retro after a merge answers: **did the docs drift?** A page found stale is fixed in the next
PR, and a drift a machine could have caught gets a check there. It also says whether the branch
and worktree went with the merge.

## Public text

The repo is public, so every file, issue, PR, commit, comment and screenshot follows these:

- No real hostnames or tailnet names: `<your-host>.<tailnet>.ts.net` or `*.example.ts.net`.
- No real logins or emails: `example.com`, `example.invalid`, or the GitHub and Anthropic
  noreply addresses.
- No personal paths: `/Users/<you>`, `~` or `/home/owner`.
- The person is **the Owner**, never a name, and never a gendered pronoun ("they").
- Screenshots come only from the seeded e2e harness, never from the Host.

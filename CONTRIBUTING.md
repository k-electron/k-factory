# Contributing

## Toolchain

The checkout carries its own Node and pnpm (PRINCIPLES.md 10):

```sh
scripts/bootstrap.sh     # once, and after .node-version, packageManager or
                         # scripts/osv-scanner.sha256 change (also fetches OSV-Scanner)
. scripts/env.sh         # in each shell: puts .runtime/bin first on PATH
pnpm install
pnpm test:e2e:install    # once: Playwright's browser, into .runtime/
git config core.hooksPath .githooks   # runs pnpm check:all before each push
```

Host dependencies for development: tmux and git.

## Everyday commands

- `pnpm dev`: the Dev instance (server on 7790 in watch mode, plus Vite). Vite sends the
  login header that `tailscale serve` would; set `K_FACTORY_ALLOWED_LOGIN` to change it.
- `pnpm check`: lint, typecheck, unit and server tests.
- `pnpm check:all`: `pnpm check`, then the browser tests. Every push runs it first.
- `pnpm test:e2e`: builds, then drives the UI on a phone and on desktop with Playwright.
  Needs `pnpm test:e2e:install` once.
- `pnpm ci:local`: everything the CI and OSV-Scanner workflows run on `main`: the lockfile
  check, lint, typecheck, the unit tests, the browser tests and OSV-Scanner over
  `pnpm-lock.yaml` (an accepted finding goes in `osv-scanner.toml`). It fails when any step
  fails.
  `pnpm ci:local --comment <PR>` also posts the commit, each step's result and time, and the
  test counts on that PR; it refuses from a working tree with changes or from a commit that
  isn't the PR's head. OSV-Scanner is the binary `scripts/bootstrap.sh` fetched into
  `.runtime/`, checked against its pinned SHA-256 before every scan.
- `pnpm format`: Biome, writing fixes.

## Tests

- `test/`: the server over HTTP and WebSocket, with real tmux on a throwaway socket and
  `test/fixtures/fake-claude.mjs` standing in for Claude Code.
- `e2e/`: the browser, against the production build. Phone first.

Demo videos of a feature aren't part of the repo: they are recorded outside it, so neither a
PR nor CI carries them.

## UI

Build from shadcn/ui components in `web/src/components/ui/` (PRINCIPLES.md 11). To add one,
copy it from the shadcn/ui registry (`new-york-v4`) and change its `cn` import to
`@/lib/utils`. Check every change on a phone-sized screen first (PRINCIPLES.md 9).

Every UI change follows `docs/ux-principles.md` and `docs/design-language.md`, from the grill
on (`docs/agents/ux.md`). Each control is chosen from what the Owner is trying to do and the
size of its set, today and as it grows, by the decision guide at the head of the design
language's §2 (ADR 0047). A new pattern, component job or token goes into the design language
before any code uses it. Review treats a broken principle or rule as a blocking violation.

## Docs

A change that alters what a reader of the docs would see or do ships its docs in the same PR, and
a change with nothing to say says "no docs" and why (ADR 0049). How each step carries it, and the
rules for public text, are in `docs/agents/docs.md`.

The docs are the README, `docs/setup.md`, `docs/recovery.md`, this file, and the user guide in
`docs/guide/` with its pictures in `docs/screenshots/` as their tickets add them. Why things are
as they are stays in the records: `GLOSSARY.md`, `docs/adr/`, `docs/ux-principles.md` and
`docs/design-language.md`.

## Work flow

The roadmap is GitHub issues, worked with Matt Pocock's skills (`AGENTS.md`). Whatever reaches
`main` reaches the Host within the hour, so `main` must always pass.

The merge gate on each pull request is a `pnpm ci:local` pass posted on the pull request for
its head commit (`pnpm ci:local --comment <PR>`): a new commit on the PR needs a new run.
GitHub Actions doesn't run on pull requests (PRINCIPLES.md 6): the CI and OSV-Scanner
workflows run after each merge to `main`, OSV-Scanner weekly too, and either can be started by
hand. The pre-push hook still runs `pnpm check:all` before every push.

A merge and its clearing up are one step (ADR 0049): GitHub deletes the PR's branch itself
(the repo's delete-on-merge setting is on), and the local branch and its worktree are removed
with the merge, never in a later cleanup.

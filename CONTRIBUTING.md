# Contributing

## Toolchain

The checkout carries its own Node and pnpm (PRINCIPLES.md 10):

```sh
scripts/bootstrap.sh     # once, and after .node-version or packageManager change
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

## Work flow

The roadmap is GitHub issues, worked with Matt Pocock's skills (`AGENTS.md`). GitHub CI runs
on pull requests to `main` and on `main`; everything else is checked locally. Whatever reaches
`main` reaches the Host within the hour, so `main` must always pass.

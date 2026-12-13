# Retro: the Host keeps no OSV-Scanner (#508)

## What changed

`scripts/cli.ts`'s `build()`, which the Host's install and each update run, bootstraps with
`--no-osv-scanner` (the option #496 added for CI). Nothing on the Host runs the scanner; only a
development checkout's `pnpm ci:local` does. So the install keeps no binary it doesn't use
(principle 10), and a refused GitHub download on a pin bump can no longer fail an update and roll
it back. A test in `test/ci-setup.test.ts` holds the build's bootstrap line to the option.

## Lessons

- When a toolchain step grows an opt-out for one caller, check its other callers the same day:
  CI and the Host had the same problem, found one PR apart.

## Not done, as obscure

- An install made before this keeps its old `.runtime/osv-scanner-*` folder until uninstall,
  which removes the whole app folder. It is a few megabytes and changes nothing the Owner sees.

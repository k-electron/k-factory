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

## CI on this PR

Red twice, on files this change doesn't touch:

- The host-lost docs screenshot threw `ECONNREFUSED`: its placeholder-Home route asked the
  stopped Host itself, so a poll in flight when the scene stopped the Host failed the test and
  never reached the page. The route now refuses such a read as the Host would (Red, then Green).
- A long-frame helper's own test counted a runner stall as 101 ms of work. Filed as #537, to be
  ranked in the roadmap with the next PR that changes the order.

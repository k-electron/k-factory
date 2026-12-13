# Retro: issue 388, k-factory checks itself against the real Claude Code at a pinned version (spec 410, tickets 411 to 413, this PR)

**Went well**

- The first CI run answered what no local test could: Claude Code 2.1.332 accepts every launch
  flag k-factory passes, `--advisor` and every effort level included (the check #2 had left
  open), and reads its flags before it looks for an account, so the probes cost no token.
- Made-up names went through every part from the start, so a pass means something: the made-up
  flag came back as `error: unknown option` in the very first run.
- One list now ties the launch, the stand-in and the real program together; the stand-in turns
  away an unlisted flag in Claude Code's own words.
- Red before each Green, including the two fixes CI's runs taught.

**Went badly**

- The plugin check failed twice in CI before it was right: Matt Pocock's plugin keeps its skills
  a folder deeper (`skills/engineering/`), and the empty home also held the marketplace's copy
  of other plugins' skills, which could have passed for missing ones. Neither could be seen
  without running the real program, which only CI may do; each fix went test-first.
- The whole-launch probe first reused a conversation id an earlier probe had given Claude Code,
  which turned it away for that reason; harmless to the verdict, but noise.
- The issue asked for setup to install the pinned version; the grill found that would replace
  the Owner's own Claude Code in every Session, so that part went to the Owner (#414) and setup
  only reads the pin.

**What review found**

- See the PR's Review section: the version reading moved beside the pin, and the Host's line is
  looked up in one place.

**UX drift:** none; nothing on screen changes.

**Did the docs drift?** CONTRIBUTING (the list, the check, moving the pin), docs/setup.md (what
the pin means for the Host), ADR 0053 and GLOSSARY's Pinned Claude Code change in this PR. The
branch and worktree go with the merge.

**Change**

- When a check depends on a program only CI may run, make its first CI run print what it saw
  (the files, the output) beside the verdict, so one failed run is enough to fix it.

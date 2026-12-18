# Retro: Mac notes in setup (#818)

A read-through of docs/setup.md against the install scripts, ahead of the Owner's first install.

## What went well

- Reading the scripts beside the doc found what a first install would hit: LaunchAgents need a
  desktop login, a Workspace in Documents asks for permission on the Mac's own screen, and the
  plugin install may need its marketplace added.
- The worry that a space in "Application Support" breaks the tests was checked rather than
  guessed: all 1117 unit tests passed from such a folder.

## What to change

- The wrapper's dry run fetched OSV-Scanner, which the Host never keeps; one flag fixes it.
- Nothing has run on a Mac yet. The first install is the real check, and its fixes go first.

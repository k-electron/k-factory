# Retro: separate Mac and Linux install steps (#803)

Direct work: docs only.

## What happened

Setup now has an Install on a Mac and an Install on Linux section, each complete with its own
commands and paths, then shared sections for after install, Matt's skills and Claude Code's
version. The README's Getting started has an On a Mac and an On Linux block, each command in
setup word for word. Putting back a Snapshot has a Mac block and a Linux block too.

## What went wrong

- #802 put both Hosts in one list of steps, with Linux as comments inside the commands. A reader
  follows one machine's steps, so each Host should have had its own section from the start.

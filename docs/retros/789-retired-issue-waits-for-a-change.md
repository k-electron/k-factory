# Retro: a deleted Idea's Issue waited for GitHub to change (#789)

Small fix, direct route.

## What happened

Volume walks with GitHub failures found it in 3 of 32 walks. When the close of a deleted Idea's
Issue failed, the Issue was kept as retired, as ADR 0014 says, but a sync closed retired Issues
only when GitHub's list of Issues had changed. A quiet repo answers 304, so the Issue stayed open.

## Fix

Every sync that reached GitHub tries the retired closes, whether the list changed or not.

## What went well

- The walks' fault steps found it within the first few minutes of a run.
- ADR 0014 already said "each sync tries the close again", so the fix makes the code match it.

## What to keep in mind

- A 304 means GitHub changed nothing, not that the board has nothing to send. Work the board
  owes GitHub belongs outside the "list changed" branch. `pushUnsynced` and `openMissing` were
  already there.

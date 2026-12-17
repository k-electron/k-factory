# Volume testing

Random walks over a running k-factory on a test bed: Workspaces and Ideas through every flow,
with odd moves on purpose (drops on Stages off the Route, moves back, skips, bursts of requests,
restarts, folders that vanish), and the data checked after every step. Claude is the mock that
echoes each prompt; GitHub is the stateful fake. This folder lives on its own branch and never
merges to main. Fixes for what it finds go to main as ordinary issues and PRs.

## API walks

```sh
WALKS=25 STEPS=40 SEED=1 OUT=/tmp/walks node_modules/.bin/vitest run -c volume-testing/vitest.config.ts
python3 volume-testing/report.py /tmp/walks
```

Each walk starts a fresh harness, takes STEPS random steps and ends with a restart. After each
step it checks that nothing answered 5xx, that every Idea sits where its last move put it, that
each Idea on the Pipeline has an Issue (or an error saying why not) whose labels and state match,
and that a restart brings the store back as it was. Findings go to `OUT/seed-N.json` with the
last steps and GitHub calls; `TRACE=1` adds each Idea and its Issue after every step, and
`WALK_FROM=n` starts at walk n to replay one. `PROGRESS=1` logs each step, with the time, to
`OUT/progress-N.log`; with `TRACE=1` a walk also keeps a copy of its harness folder (database,
fake repos, gh calls) in `OUT/root-<walk>.d`.

### GitHub failures (`FAULTS=1`)

With `FAULTS=1`, about one step in six runs while GitHub misbehaves, in every Workspace's fake
repo at once:

- **down**: every gh call fails, as with no network;
- **lost**: GitHub makes each change, then the call reports failure, as with a timeout;
- **fail-path**: one kind of call fails (opening an Issue, making or removing a label, editing an
  Issue, reading Issues);
- **crash**: GitHub makes a change and its answer is held, then the Host dies (`h.crash`: the
  database keeps only what was committed) and starts again.

Then GitHub is put right and the board's minute sync runs twice, and the usual checks follow,
plus one more: every Idea not Done in a folder that exists has its Issue. `report.py` counts the
fault steps.

## Phone UI walks

```sh
node_modules/.bin/vite build
UI_WALKS=40 UI_STEPS=25 UI_SEED=100 OUT=/tmp/ui-walks \
  node_modules/.bin/playwright test -c volume-testing/playwright.config.ts --workers 4
```

Each walk is a Pixel 7 with touch: long-press drags of a chip onto any stop, swipes that should
move nothing, a release halfway, a second drag before the first lands, a tap then Back, a move
from another Device during a drag, and reloads. A dialog that asks (Finish with a running Session)
gets a random answer. After each step it checks for page errors and 5xx answers, and that the
board draws each Idea at the Stage the server holds.

## Runs (16 and 17 Dec)

- About 314 API walks, about 12,000 steps; 40 phone UI walks, 1,000 touch steps.
- With GitHub failures (`FAULTS=1`): 76 walks before #789's fix, then 104 walks, 4,160 steps
  (690 under a fault, 150 of them Host crashes), with no findings.
- Real faults found and fixed on main: #779 (a Session left running when its Idea was deleted as
  it started), #781 (a child decision deleted during a sync came back, with its Issue closed),
  #782 (a message to a Session closed a moment earlier answered 500), #785 (an Idea deleted while its folder was missing left its Issue open), #787 (an Issue
  opened as the Host died, or whose answer was lost, made a second Issue and Idea), #789 (a
  deleted Idea's Issue stayed open when GitHub was down at the delete).
- Findings that were the walk, not the product: a check made while a label write was still queued
  (fixed by settling until the gh call count holds still for most of a second).

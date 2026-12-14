# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the "Label in our tracker" column to match whatever vocabulary you actually use.

## Every label in use

Beside the triage roles, these are the labels on k-electron/k-factory's issues. The roadmap
dashboard and `docs/roadmap/order.txt` read them; `docs/agents/builders.md` says how they are
set when an issue is filed or triaged.

### Kind of work: `type:`, exactly one per issue

| Label            | The work                                                         |
| ---------------- | ---------------------------------------------------------------- |
| `type:prd`       | A product requirements document that tickets or a map come from  |
| `type:map`       | A wayfinder map of decision tickets, for work too big for one go |
| `type:grill`     | A grill: questions to settle before a spec                       |
| `type:research`  | A question answered from primary sources, into `docs/research/`  |
| `type:prototype` | A throwaway prototype that answers a design question             |
| `type:spec`      | A spec, from a grill, that tickets are cut from                  |
| `type:ticket`    | One ticket of a spec, built on its own branch                    |
| `type:direct`    | A small, tightly defined change built straight from the issue    |
| `type:flake`     | A flaky or red check: its cause found and fixed, never retried   |
| `type:bug`       | Something that doesn't work                                      |
| `type:diagnose`  | A bug whose cause is still to be found                           |
| `type:triage`    | Issues to sort, label and route                                  |
| `type:docs`      | Docs alone                                                       |
| `type:chore`     | A one-off step, such as a check on the Host                      |

The wayfinder skill's own labels (`wayfinder:map`, `wayfinder:grilling`, `wayfinder:research`,
`wayfinder:prototype`, `wayfinder:task`) mark a map's decision tickets; the dashboard counts
them as the matching type.

### Route: `size:`

| Label          | Route                                            |
| -------------- | ------------------------------------------------ |
| `size:direct`  | Small fix or config change: implement directly   |
| `size:feature` | A feature: the grill flow (grill, spec, tickets) |
| `size:large`   | Too big for one session: wayfinder               |

### Workstream: `track:`

`track:features` (new capabilities), `track:infra` (install, hosting and CI), `track:flakes`
(a flaky or red check), `track:docs`, `track:ux-audit` (screens fixed to their Intent),
`track:storyboards` (Intent Storyboards and their walks), `track:elevation` (shadows and shades)
and `track:motion` (transitions and movement).

### Order: `wave:`

`wave:1` (red `main`, flakes, blockers, foundations), `wave:2` and `wave:3` (each builds on the
one before), `wave:4` (last, or waits on the Owner). The order in `docs/roadmap/order.txt`
comes first; waves are what the dashboard falls back to without it.

### The handoff: `phase:` and `goal:handoff`

- `goal:handoff` on exactly one issue: the handoff goal, the Owner developing k-factory with
  k-factory.
- `phase:pre-handoff`: comes before the handoff. Anything the goal waits on counts as before it
  without the label.
- `phase:post-handoff`: planned for after it, the Owner's roadmap. Mark it explicitly.
- `parked`: kept for later, out of the active order, until the Owner brings it back.

### Others

`spec` is the older mark of a spec, kept beside `type:spec` on the specs that had it; `adr` is
on no issue. `ux-audit` marks a UI choice that doesn't fit what the Owner is trying to do (ADR 0047).
`accessibility` marks a barrier to people with disabilities. GitHub's defaults (`bug`,
`enhancement`, `documentation`, `duplicate`, `invalid`, `question`, `good first issue`,
`help wanted`) and Dependabot's (`dependencies`, `javascript`) keep their usual meanings.

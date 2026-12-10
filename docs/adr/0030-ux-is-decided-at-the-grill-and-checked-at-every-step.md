# 30. UX is decided at the grill and checked at every step

The Owner asked to use the UX push to get disciplined on UX, so that future features are in
line from inception. Until now the philosophy and design language (ADR 0028) were applied after
the fact, by an audit that found gaps in shipped features.

## Decision

UX is part of each step of the workflow, as `docs/agents/ux.md` sets out:

1. `CLAUDE.md` points every session at `docs/agents/ux.md`, and through it at the principles and
   the design language.
2. Every grill settles UX intent first: the job, how often, the context and what a mistake
   costs, and records it.
3. Every spec that touches the UI has a UX section that derives placement, pattern, component,
   motion and copy from the docs, citing principle and section numbers.
4. Every UI ticket's acceptance criteria name the UX checks that apply.
5. Code review checks the diff against both documents, and a violation blocks the merge.
6. The automated UX checks run in `pnpm check:all`, on every push and in CI.
7. Each retro asks whether the UX drifted, and a missing principle, rule or check is added in
   the next PR.

The documents stay living: a new pattern, component job or token goes into the design language
before any code uses it.

## Considered Options

- **Keep auditing after the fact.** It finds gaps only once they ship, and the fix redoes work.
- **A UX sign-off by the Owner on every spec.** It would make the Owner a step in every
  feature, which they asked not to be. Questions only they can judge still go to them.
- **A separate UX review axis.** The two docs are standards like CONTRIBUTING.md, so the
  Standards reviewer carries them, and the Spec reviewer checks the spec's UX section.

## Consequences

- Specs grow a UX section. Open specs written before this get theirs before their next ticket.
- Reviews can block on a UX rule, so a rule that turns out wrong changes by ADR, not by
  exception.
- The retros record UX drift, so a gap in the docs shows up within one ticket.

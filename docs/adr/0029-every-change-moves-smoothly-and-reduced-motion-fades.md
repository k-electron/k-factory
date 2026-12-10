# 29. Every change moves smoothly, and reduced motion fades

The Owner's rule: every transition and movement has to be smooth, without exception. An audit of every place something moves (`docs/research/motion-audit.md`) found the tokens and the sheet timings right, and most other changes jumping: a dropped chip reappears at its old Stop, pages and views cut, notices push the terminal and resize the Session, sheets empty as they close, and the theme switch fades in patches.

## Decision

- Principle 27 and design language §1.6 make smoothness a hard rule with ten parts: only transform and opacity move; the three tokens; no layout shift for any action; lists slide from where they were; pages and views run View Transitions; the theme cross-fades in one frame; a drag follows the finger and lands in place; reduced motion fades; loading keeps its space; no jank.
- Under `prefers-reduced-motion`, motion becomes an opacity fade at `close`, not 0 ms. This replaces "all of it goes to zero" from ticket 127. A cut is a jump, and Apple and MDN both describe reduced motion as replacing movement with a dissolve, not removing every transition.
- Smoothness is checked automatically where a browser can measure it: a source scan, layout shift around each action, which properties animate, the reduced-motion fades and long animation frames. These run in Chromium, because Safari reports none of them. What only an iPhone shows goes on the list for the first real run.

## Considered Options

- **Keep reduced motion at zero.** Simpler, and what ships today, but every change then cuts, which breaks the Owner's rule for anyone with Reduce Motion on.
- **A motion library (Motion, React Spring).** It would do FLIP and shared elements for us, but adds a dependency for what View Transitions and the Web Animations API already do in the browsers k-factory supports.

## Consequences

- Tickets #187 (foundation, first) to #192 under #169.
- `e2e/motion-phone.spec.ts`'s reduced-motion test changes with #187.
- A UI change that jumps fails review against §1.6, and its e2e measures it where it can.

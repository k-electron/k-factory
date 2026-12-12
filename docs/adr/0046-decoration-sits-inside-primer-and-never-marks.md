# 46. Decoration sits inside Primer, on surfaces, and never marks

k-factory was Primer-flat: bordered plain cards on a plain page, a still dot for a running Session, little motion beyond sheets and the board's glide. Two rules made it so: principle 24 ("Colour carries meaning only") and principle 27 ("Motion ... is never decoration"). The Owner asked for "pizzaz" (spec #238) and, asked the one question only the Owner could answer, ruled: decorative colors, gradients, glows, motion and the like are allowed, as long as they look good with the theme and color scheme.

## Decision

- **Principle 24 becomes "Calm by default, colour with care."** Status colour still appears only when something needs the Owner or a value crosses a line, and quiet marks still sit beside a name or a shape. Decoration may add colour on surfaces, from the Decor role only, and never as a mark: no dot, icon, badge, status text, count or chip border is drawn in Decor.
- **Principle 27 keeps its rule and drops "never decoration".** Motion explains a change or adds delight, and decorative motion has limits of its own in design language §1.6. Smoothness stays the hard rule of ADR 0029.
- **A Decor colour role** (design language §1.1): three of Primer's own hues that are not status hues, accent blue (`fgColor-accent`), cyan (`color-ansi-cyan`) and sponsors pink (`fgColor-sponsors`), each with its light and dark value. Green, amber, red and purple stay with Live, Attention, Danger and Done, so no wash can be read as status. One wash-alpha token per Appearance caps how strongly Decor shows over a surface, set so that foreground and muted text keep 4.5:1 and the Live and Attention markers 3:1 over the strongest blend (`test/contrast.test.ts`).
- **Expressive motion beside functional motion** (§1.6): a `reveal` token (450 ms on Stripe's out-curve) for an 8 px rise with a fade; a stagger of 40 ms a step, six steps at most, on a page's or sheet's first draw only; a 1 px lift under a mouse and a press to 98% under a finger; ambient loops that move by transform and opacity only, pause when the page is hidden or the element off-screen, stand still under reduced motion, and run one to a page (live ripples aside). Box-shadow, filter and background-position never animate: a glow is a blurred layer that fades.
- **Where it goes, and where it never goes** (§3.12): on surfaces (page backgrounds, card hovers, sheet headers, hairlines, empty-state art); never on marks, page notices, Callouts, AlertDialogs, the terminal or the Reading view.
- **Hand-built art** (§2): an empty state's illustration and a Workspace card's Pipeline miniature, inside shadcn's Empty and Card, `aria-hidden`, drawn with tokens only. shadcn has no component for either (PRINCIPLES.md 11).

## Considered Options

- **A WebGL mesh gradient, as Stripe draws one.** The look, but a GPU context and battery for a background on a phone. A few radial gradients drifting by transform give it for a compositor-only cost.
- **A motion library.** Dropped, as in ADR 0029: CSS and the Web Animations API already do it.
- **Primer Brand's 100 ms stagger.** A marketing page's pace; a list of six would take a second. The Owner never waits for an animation (§1.6, rule 10), so a step is 40 ms.
- **Decorating with the status hues.** Green, amber, red and purple washes would read as Running, Waiting, failed and done. Meaning comes first.

## Consequences

- Tickets #239 (this foundation: the docs, every token, keyframe and reduced-motion rule, the shared helpers and the Design page) to #249 under #238 apply the classes rather than edit the stylesheet.
- The motion scan also bans animating box-shadow, filter and background-position, and checks that the reduced-motion block stops every decorative loop. e2e gains a backdrop-contrast check and a loop check.
- The Reading view keeps the accents ADR 0045 gave it and nothing more from this spec; the Owner's message bubble, a tinted surface, takes its tint from Decor blue rather than the Accent.
- Decor, reveal and glow are design-language words, not domain words, so GLOSSARY.md doesn't change.
- What only an iPhone shows (sustained loops, heat) joins `docs/research/motion-audit.md` §5.

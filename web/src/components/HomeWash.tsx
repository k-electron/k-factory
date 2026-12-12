import { type CSSProperties, useRef } from "react";
import { usePauseWhenUnseen } from "../decoration";

/**
 * The mesh: the three Decor hues as soft pools of light that blend into each other in oklch.
 * Each is drawn at full strength here; the layer shows them at the wash alpha, so where they
 * overlap they never add up past it (design language 1.1).
 */
const MESH: CSSProperties = {
  backgroundImage: [
    "radial-gradient(circle at 18% 30% in oklch, var(--decor-blue), transparent 42%)",
    "radial-gradient(circle at 55% 12% in oklch, var(--decor-cyan), transparent 38%)",
    "radial-gradient(circle at 86% 36% in oklch, var(--decor-pink), transparent 42%)",
  ].join(", "),
};

/**
 * Home's colour wash (ticket 240, design language 3.12): Stripe's mesh gradient in the Decor
 * hues across the top of Home's content, drifting slowly by transform and fading into the page.
 * It lies behind the content, so it adds no height and moves nothing, and the Workspace cards'
 * own surfaces keep their text off it. It is Home's one decorative loop: it rests while the page
 * is hidden or it is scrolled off-screen, and stands still under reduced motion (index.css).
 * Put it first in a `relative isolate` scrolling container.
 */
export function HomeWash() {
  const layer = useRef<HTMLDivElement>(null);
  usePauseWhenUnseen(layer);
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 overflow-hidden [mask-image:linear-gradient(to_bottom,black,transparent)]"
    >
      <div
        ref={layer}
        aria-hidden
        data-slot="home-wash"
        className="decor-drift absolute -inset-1/4 opacity-(--decor-wash-alpha)"
        style={MESH}
      />
    </div>
  );
}

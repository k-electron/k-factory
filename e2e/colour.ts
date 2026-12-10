import type { Page } from "@playwright/test";

/**
 * What `colour` (any CSS colour: a token as `var(--background)`, a hex, a name) computes to on
 * this page, as `rgb(…)`, for comparing with what an element shows.
 */
export function computedColour(page: Page, colour: string): Promise<string> {
  return page.evaluate<string>(`(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = ${JSON.stringify(colour)};
    document.body.append(probe);
    const computed = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return computed;
  })()`);
}

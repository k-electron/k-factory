import type { Page } from "@playwright/test";

/** Primer's page background (bgColor-default) in each colour scheme, as the browser computes it. */
export const PRIMER_BACKGROUND = { light: "rgb(255, 255, 255)", dark: "rgb(13, 17, 23)" };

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

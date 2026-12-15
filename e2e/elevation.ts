import type { Locator, Page } from "@playwright/test";

/**
 * Reading levels and shades off the page (design language 1.5, tickets 351 and 356): a token's
 * computed value, what an element casts and stands on, and every element that casts a shadow.
 */

/** A token's value as the page computes it, through a probe that wears it. */
export const token = (
  page: Page,
  property: "box-shadow" | "background-color",
  value: string,
) =>
  page.evaluate(
    ([property, value]) => {
      const probe = document.createElement("div");
      probe.style.setProperty(property, value);
      document.body.append(probe);
      const computed = getComputedStyle(probe).getPropertyValue(property);
      probe.remove();
      return computed;
    },
    [property, value] as const,
  );
/**
 * An element's shadow, less the transparent layers Tailwind keeps for its rings: what it casts.
 */
export const shadowOf = (locator: Locator) =>
  locator.evaluate((element) =>
    getComputedStyle(element)
      .boxShadow.split(/,(?![^(]*\))/)
      .map((part) => part.trim())
      .filter((part) => !part.startsWith("rgba(0, 0, 0, 0)"))
      .join(", "),
  );
export const groundOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).backgroundColor);

/**
 * Each drawn element that casts a shadow, by what it is, rings left out: a focus ring is a
 * box-shadow with no offset and no blur, and marks focus, not a level.
 */
export const shadowed = (page: Page) =>
  page.evaluate(() => {
    const ringOnly = (shadow: string) =>
      shadow
        .split(/,(?![^(]*\))/)
        .every((part) => /\b0px 0px 0px\b/.test(part) || /rgba\(0, 0, 0, 0\)/.test(part));
    return [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((element) => element.getClientRects().length > 0)
      .filter((element) => {
        const shadow = getComputedStyle(element).boxShadow;
        return shadow !== "none" && !ringOnly(shadow);
      })
      .map(
        (element) =>
          (element.getAttribute("data-glide")?.startsWith("idea:") ? "chip" : null) ??
          element.getAttribute("data-slot") ??
          element.getAttribute("aria-label") ??
          element.tagName.toLowerCase(),
      );
  });

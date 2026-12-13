import type { Locator, Page } from "@playwright/test";

/** Primer's page background (bgColor-default) in each colour scheme, as the browser computes it. */
export const PRIMER_BACKGROUND = { light: "rgb(255, 255, 255)", dark: "rgb(13, 17, 23)" };

/**
 * The raised face what floats stands on (design language 1.5, ticket 283): the card in light, a
 * step lighter than the page in dark (Primer's neutral 3), as the browser computes it.
 */
export const PRIMER_RAISED = { light: "rgb(255, 255, 255)", dark: "rgb(33, 40, 48)" };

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

/** What `backdropContrast` found: the worst ratio, the text's colour and the pixel behind it. */
export interface Backdrop {
  ratio: number;
  text: string;
  worst: string;
}

/**
 * The contrast between `text`'s colour and the worst pixel of what lies behind its box (ticket
 * 239, design language 3.12): the text is hidden, its box is screenshot, and every pixel left is
 * compared with the colour the text was drawn in. Text over a wash, a gradient or a glow reads
 * when this is 4.5 or more.
 */
export async function backdropContrast(text: Locator): Promise<Backdrop> {
  const page = text.page();
  const colour = await text.evaluate((el) => getComputedStyle(el).color);
  await text.evaluate((el) => {
    el.setAttribute("data-backdrop-probe", "");
    const hide = document.createElement("style");
    hide.id = "backdrop-probe";
    hide.textContent = `[data-backdrop-probe], [data-backdrop-probe] * {
      color: transparent !important; text-decoration-color: transparent !important;
      text-shadow: none !important; transition: none !important; }`;
    document.head.append(hide);
  });
  // The text's own screenshot, not the page's clipped to a box read a step before: Playwright
  // scrolls it into view and reads its box in one go, so a page that moves in between (WebKit on
  // an iPhone did, ticket 391) can't leave the box outside the picture.
  const shot = await text.screenshot();
  await text.evaluate((el) => {
    el.removeAttribute("data-backdrop-probe");
    document.getElementById("backdrop-probe")?.remove();
  });
  return page.evaluate(
    async ({ png, colour }) => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("no 2d canvas");
      // The text's colour as sRGB channels, whatever CSS colour the browser wrote it in.
      canvas.width = canvas.height = 1;
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      const [tr = 0, tg = 0, tb = 0, ta = 255] = context.getImageData(0, 0, 1, 1).data;
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      canvas.width = image.width;
      canvas.height = image.height;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      const linear = (c: number) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (r: number, g: number, b: number) =>
        0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      let ratio = Number.POSITIVE_INFINITY;
      let worst = "";
      for (let at = 0; at < pixels.length; at += 4) {
        const [r = 0, g = 0, b = 0] = pixels.slice(at, at + 3);
        // Text drawn see-through shows what is behind it through its own colour.
        const a = ta / 255;
        const ink = luminance(
          tr * a + r * (1 - a),
          tg * a + g * (1 - a),
          tb * a + b * (1 - a),
        );
        const back = luminance(r, g, b);
        const here = (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05);
        if (here < ratio) {
          ratio = here;
          worst = `rgb(${r}, ${g}, ${b})`;
        }
      }
      return { ratio, text: colour, worst };
    },
    { png: shot.toString("base64"), colour },
  );
}

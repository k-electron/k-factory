import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 242 (spec 238, ADR 0046), on a wide screen with a mouse: an Idea chip lifts 1 px and a
 * Decor glow fades in behind it, it doesn't press in, and once a drag picks it up it keeps the
 * look a dragged chip has today (design language 1.5, 3.6).
 */
let h: Harness;

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "a mouse on a wide screen");
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h?.close();
});

/** A Workspace with "Dark mode" at Grill, its line drawn in. */
async function board(page: Page) {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const grill = (await h.state()).flows.find((flow) => flow.name === "Grill");
  const id = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Dark mode",
    })
  ).body.id;
  await h.api("POST", `/api/ideas/${id}/moves`, { flowId: grill?.id });
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).not.toHaveAccessibleDescription(/Not synced yet/);
  await page.waitForTimeout(900);
  return chip;
}

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, under a mouse a chip lifts 1 px and a Decor glow fades in, and it doesn't press in`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    const chip = await board(page);
    const glow = chip.locator(".decor-glow");
    await expect(glow).toHaveCSS("opacity", "0");
    expect(await glow.getAttribute("aria-hidden")).toBe("true");

    const shift = await shiftDuring(page, () => chip.hover());
    expect(shift).toBeLessThan(0.001);
    await expect(chip).toHaveCSS("translate", "0px -1px");
    await expect(glow).toHaveCSS("opacity", "1");
    expect(await glow.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      await computedColour(
        page,
        "color-mix(in oklch, var(--decor-blue) calc(var(--decor-wash-alpha) * 100%), transparent)",
      ),
    );
    await testInfo.attach(`lifted, ${scheme}`, {
      body: await chip.screenshot(),
      contentType: "image/png",
    });

    await page.mouse.down();
    await page.waitForTimeout(150);
    await expect(chip).toHaveCSS("scale", "none");
    await page.mouse.up();

    const moved = (await recorded(page)).filter((each) => each.on === "Dark mode");
    expect(moved.flatMap((each) => each.properties)).toContain("translate");
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  });
}

test("a chip picked up by the mouse keeps the look of a dragged chip: no lift, no glow", async ({
  page,
}) => {
  const chip = await board(page);
  const box = await chip.boundingBox();
  if (!box) throw new Error("no chip");
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(at.x, at.y);
  await expect(chip).toHaveCSS("translate", "0px -1px");
  await page.mouse.down();
  await page.mouse.move(at.x, at.y + 10, { steps: 4 });
  await page.mouse.move(at.x, at.y + 2, { steps: 4 });
  await expect(page.locator("[data-dragged-chip]")).toBeVisible();
  // The pointer is still over the chip, and still it neither lifts nor glows.
  await expect(chip).toHaveCSS("translate", "none");
  await expect(chip.locator(".decor-glow")).toHaveCSS("opacity", "0");
  await expect(chip).toHaveCSS("opacity", "0.4");
  await page.mouse.move(at.x, at.y);
  await page.mouse.up();
  await expect(page.locator("[data-dragged-chip]")).toHaveCount(0);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

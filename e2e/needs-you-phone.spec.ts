import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly } from "./engines.ts";
import { alphaAndBeta, worldOf } from "./storyboard-world.ts";

/**
 * Ticket 452 (#172, principle 17): a Session Waiting or with a Bell shows beyond its chip, in
 * words, on its Flow's tab and its Workspace's card, and a board opens on the tab that needs
 * the Owner. Storyboards 1 and 3.
 */
let h: Harness;

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** The Session of the Idea titled `title`. */
async function sessionOfIdea(title: string): Promise<string> {
  const { ideas } = await h.state();
  const id = ideas.find((each) => each.title === title)?.id ?? "";
  return worldOf(h).sessionOf(id);
}

test(
  "a Waiting Session on another Flow shows on that tab and on Home, in words",
  chromiumOnly(
    "an iPhone's 390 px row fits only the shown Flow's tab beside More, issue 535",
  ),
  async ({ page }) => {
    await alphaAndBeta(h);
    await page.goto(h.base);
    const alpha = page.locator("[data-slot=workspace-card]", { hasText: "alpha" });
    const beta = page.locator("[data-slot=workspace-card]", { hasText: "beta" });
    await expect(alpha.getByText("1 Waiting", { exact: true })).toBeVisible();
    await expect(beta).not.toContainText("Waiting");
    // The words are a mark: they take no motion, as a Waiting Session gets none (design language
    // 3.12, principle 18).
    await expect(alpha.locator("[data-slot=needs-you]")).toHaveCSS(
      "animation-name",
      "none",
    );

    // A Bell on the Wayfinder line joins it, after Waiting.
    await h.send(await sessionOfIdea("Onboarding tour"), "/bell");
    await expect(alpha.getByText("1 Bell", { exact: true })).toBeVisible();
    await expect(alpha).toContainText(/1 Waiting.*1 Bell/);

    await alpha.getByRole("button", { name: "alpha" }).click();
    // It opens on Grill, where the Waiting Session is, though Wayfinder moved last.
    const grill = page.getByRole("tab", { name: /^Grill/ });
    await expect(grill).toHaveAttribute("aria-selected", "true");
    await expect(grill).toHaveAccessibleName("Grill 3 1 Waiting");
    await expect(page.getByRole("tab", { name: /^Wayfinder/ })).toHaveAccessibleName(
      "Wayfinder 2 1 Bell",
    );
    await expect(
      page
        .getByRole("region", { name: "Grill" })
        .getByRole("button", { name: "Share sheet", exact: true }),
    ).toBeVisible();
  },
);

test("on a 390 px phone, a Bell on a Flow under More shows on More, in words (issue 535)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await alphaAndBeta(h);
  await h.send(await sessionOfIdea("Onboarding tour"), "/bell");
  await page.goto(h.base);
  const alpha = page.locator("[data-slot=workspace-card]", { hasText: "alpha" });
  await expect(alpha.getByText("1 Bell", { exact: true })).toBeVisible();
  await alpha.getByRole("button", { name: "alpha" }).click();
  await expect(page.getByRole("tab", { name: /^Grill/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  // Only the shown Flow's tab fits beside More, so the Bell's Flow is under More, and More says
  // so without being opened.
  await expect(page.getByRole("tab", { name: /^Wayfinder/ })).toHaveCount(0);
  const more = page.getByRole("button", { name: "More Flows, 1 Bell" });
  await expect(more).toBeVisible();
  await expect(more.getByText("1 Bell", { exact: true })).toBeVisible();
  // The row doesn't scroll sideways.
  const flows = page.getByRole("tablist", { name: "Flows" });
  expect(
    await flows.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
  await more.click();
  await expect(page.getByRole("menuitem", { name: /^Wayfinder/ })).toContainText(
    "1 Bell",
  );
});

test("an address's Flow tab still opens that tab, though another needs the Owner", async ({
  page,
}) => {
  await alphaAndBeta(h);
  const { workspaces, flows } = await h.state();
  const alpha = workspaces.find((each) => each.name === "alpha")?.id;
  const wayfinder = flows.find((each) => each.name === "Wayfinder")?.id;
  await page.goto(`${h.base}/w/${alpha}?flow=${wayfinder}`);
  await expect(page.getByRole("tab", { name: /^Wayfinder/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

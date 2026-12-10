import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * Ticket 201: Settings → Design shows the design language as the app draws it, under the doc's
 * section numbers, from the app's own tokens and components. Light and Dark change that page
 * only, and each motion token plays on its own Button.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async ({ page }) => {
  // The video ends with the demo, before the server goes.
  await page.close();
  await h.close();
});

const section = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

async function playMotion(page: Page) {
  const motion = section(page, "1.6 Motion");
  for (const token of ["open", "close", "hover"]) {
    const row = motion.getByRole("listitem").filter({
      has: page.getByRole("button", { name: `Play ${token}` }),
    });
    await tap(row.getByRole("button", { name: `Play ${token}` }));
    await spotlight(row, `${token}: its own timing, read from the app`, 1800);
  }
}

test("Design page in Settings, light and dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`${h.base}/settings`);
  await chapter(page, "Settings → Design", "The design language as the app draws it");
  const design = page.getByRole("region", { name: "Design" });
  await spotlight(design, "One level down in Settings");
  await tap(design.getByRole("button", { name: "Show the design language" }));
  await expect(page).toHaveURL(`${h.base}/settings/design`);

  const shownIn = page.getByRole("radiogroup", { name: "Shown in" });
  await spotlight(shownIn, "Light and Dark, for this page only");
  const colours = section(page, "1.1 Colour roles");
  await spotlight(
    colours.getByRole("list", { name: "Neutral" }),
    "Each role's real tokens",
  );
  await spotlight(
    section(page, "1.2 Type").getByRole("list"),
    "Type, with what the browser makes of it",
  );

  await chapter(page, "Motion", "Each token plays only on its Button");
  await playMotion(page);

  await chapter(page, "Components", "Each one for its job, in its states");
  await spotlight(
    section(page, "2.2 Status and feedback").getByRole("meter").first(),
    "The app's own Meter",
  );
  await tap(page.getByRole("button", { name: "Open a Dialog" }));
  await spotlight(page.getByRole("dialog"), "A real Dialog, at the open timing");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await chapter(page, "Dark", "The same page, in the other Appearance");
  await tap(shownIn.getByRole("radio", { name: "Dark" }));
  await spotlight(
    colours.getByRole("list", { name: "Neutral" }),
    "Dark's values, read live",
  );
  await playMotion(page);
  await tap(page.getByRole("button", { name: "Open a Sheet" }));
  await spotlight(page.getByRole("dialog"), "What it opens is dark too");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await chapter(page, "Patterns", "One example of each, under the doc's numbers");
  await spotlight(
    section(page, "3.2 Status and notices").getByRole("status"),
    "A notice over the page",
  );
  const feedback = section(page, "3.10 Situational feedback and page notices");
  await tap(feedback.getByRole("button", { name: "Move to Spec" }));
  await spotlight(page.getByRole("alert").last(), "A Callout at its control");
  await page.keyboard.press("Escape");

  await chapter(page, "Back", "Settings keeps the Device's own Appearance");
  await tap(page.getByRole("button", { name: "Back" }));
  await expect(page).toHaveURL(`${h.base}/settings`);
  const appearance = page.getByRole("region", { name: "Appearance" });
  await expect(appearance.getByRole("radio", { name: "Follow the phone" })).toBeChecked();
  await spotlight(appearance, "Still following the phone, in light");
});

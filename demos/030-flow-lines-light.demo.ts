import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { DEFAULT_FLOWS } from "../src/shared/pipeline.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #126: all eight Flow lines, readable in light and in dark. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

const FLOWS = DEFAULT_FLOWS.map((flow) => flow.name);

const flowTabs = (page: Page) => page.getByRole("tablist", { name: "Flows" });

async function everyLine(page: Page, scheme: string) {
  for (const flow of FLOWS) {
    const tab = flowTabs(page).getByRole("tab", { name: new RegExp(`^${flow}`) });
    await tap(tab);
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await spotlight(page.getByRole("main"), `${flow}, in ${scheme}`);
  }
}

test("Flow lines in light and dark", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`${h.base}/w/${ws}`);
  await expect(flowTabs(page)).toBeVisible();

  await chapter(page, "Flow lines in light", "Each keeps its colour, darker so it reads");
  await everyLine(page, "light");

  await chapter(page, "Flow lines in dark", "The phone switches to dark");
  await page.emulateMedia({ colorScheme: "dark" });
  await everyLine(page, "dark");
});

import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a Move shows in the Idea's History, and another Device sees it at once", async ({
  context,
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  const other = await context.newPage(); // a second Device
  await other.goto(`${h.base}/w/${ws.body.id}`);
  await expect(other.getByRole("tab", { name: /Grill/ })).toContainText("0");

  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Grill" }).click();

  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem")).toHaveText([/Idea queue\s*→\s*Grill/]);
  await expect(other.getByRole("tab", { name: /Grill/ })).toContainText("1");
});

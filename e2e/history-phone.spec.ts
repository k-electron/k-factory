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

test("the History lists Moves and Sessions in order, and another Device sees a Move at once", async ({
  context,
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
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

  await h.api("POST", `/api/ideas/${idea.body.id}/sessions`, {
    prompt: "",
    mode: "fresh",
    launch: { model: "default", effort: "default", advisor: "default" },
  });
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Spec" }).click();
  await expect(history.getByRole("listitem")).toHaveText([
    /Idea queue\s*→\s*Grill/,
    /Session at Grill/,
    /Grill\s*→\s*Spec/,
  ]);
});

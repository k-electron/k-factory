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

test("Settings adds a Stage, moves it up, and removes it after asking", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  const stages = page.getByRole("list", { name: "Stages" });
  const names = () => stages.getByRole("heading");
  const before = await h.state();
  await expect(names()).toHaveCount(before.stages.length);

  await page.getByLabel("New Stage").fill("Deploy");
  await page.getByRole("button", { name: "Add Stage" }).click();
  const count = before.stages.length;
  const last = before.stages.at(-1)?.name;
  await expect(names().last()).toHaveText(`${count + 1}. Deploy`);

  const deploy = stages.getByRole("listitem").filter({ hasText: "Deploy" });
  await deploy.getByRole("button", { name: "Move Deploy up" }).click();
  await expect(names().nth(count - 1)).toHaveText(`${count}. Deploy`);
  await expect(names().last()).toHaveText(`${count + 1}. ${last}`);

  await deploy.getByRole("button", { name: "Remove Deploy" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(stages.getByText("Deploy")).toHaveCount(0);
  await expect(names()).toHaveCount(before.stages.length);
});

test("removing a Stage that holds an Idea says which Idea", async ({ page }) => {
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
  const { stages } = await h.state();
  const done = stages.at(-1);
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: done?.id });

  await page.goto(`${h.base}/settings`);
  const card = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ hasText: "Done" });
  await card.getByRole("button", { name: "Remove Done" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(card.getByRole("alert")).toContainText("Dark mode (alpha)");
});

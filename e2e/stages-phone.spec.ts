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

test("Settings adds a Stage, moves it up and down, and removes it after asking", async ({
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
  await deploy.getByRole("button", { name: "Move Deploy down" }).click();
  await expect(names().last()).toHaveText(`${count + 1}. Deploy`);

  // The ends can't move further, and the icon controls are big enough for a thumb.
  const first = before.stages[0]?.name;
  await expect(stages.getByRole("button", { name: `Move ${first} up` })).toBeDisabled();
  await expect(deploy.getByRole("button", { name: "Move Deploy down" })).toBeDisabled();
  for (const name of ["Move Deploy up", "Move Deploy down", "Remove Deploy"]) {
    const control = deploy.getByRole("button", { name });
    const box = await control.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(40);
    expect(box?.width).toBeGreaterThanOrEqual(40);
  }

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
  const grill = stages.find((s) => s.name === "Grill");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill?.id });

  await page.goto(`${h.base}/settings`);
  const card = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ hasText: "Grill" })
    .first();
  await card.getByRole("button", { name: "Remove Grill" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(card.getByRole("alert")).toContainText("Dark mode (alpha)");
});

test("a Continue Stage's Prompt on return is edited in Settings; a Fresh Stage has none (#101)", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  const card = (name: string) =>
    page
      .getByRole("list", { name: "Stages" })
      .getByRole("listitem")
      .filter({
        has: page.getByRole("heading", { name: new RegExp(`\\d+\\. ${name}$`) }),
      });
  const grill = card("Grill");
  const onReturn = grill.getByLabel("Prompt on return");
  await expect(onReturn).toHaveValue(/^\/grill-with-docs\n\nWe're back on this Idea/);

  const prototype = card("Prototype");
  await expect(prototype.getByLabel("Prompt on return")).toHaveCount(0);
  await prototype.getByRole("tab", { name: "Continue" }).click();
  await expect(prototype.getByLabel("Prompt on return")).toHaveValue("");

  await onReturn.fill("Back again: read {{issue}}");
  await grill.getByRole("button", { name: "Save" }).click();
  await expect(grill.getByRole("button", { name: "Saved" })).toBeVisible();
  await page.reload();
  await expect(card("Grill").getByLabel("Prompt on return")).toHaveValue(
    "Back again: read {{issue}}",
  );
});

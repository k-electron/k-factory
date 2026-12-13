import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/** Ticket 341: an Idea's sheet never scrolls sideways on a phone (PRINCIPLES.md 9). */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a sheet whose Session is carried on and waiting for you fits a 390 px phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "Dark mode" })
  ).body;
  const stageId = async (name: string) =>
    (await h.state()).stages.find((stage) => stage.name === name)?.id;
  const opened = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.id}/moves`,
    { to: await stageId("Grill") },
  );
  const sessionId = opened.body.sessionId;
  await expect.poll(() => h.screen(sessionId)).toContain("/grill-with-docs");
  await h.api("POST", `/api/ideas/${idea.id}/moves`, { to: await stageId("Spec") });
  await expect.poll(() => h.screen(sessionId)).toContain("/to-spec");
  await h.send(sessionId, "/ask");

  await page.goto(`${h.base}/w/${ws.id}`);
  await page
    .getByRole("region", { name: "Spec" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  const row = sheet.getByRole("region", { name: "History" }).getByRole("listitem").last();
  await expect(row).toContainText("Waiting for you");
  await expect(row).toContainText(/Session at Spec, carried on/);

  expect(
    await sheet.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
  // The row's controls are on the phone, at its right edge or before it.
  const open = await row.getByRole("button", { name: "Open terminal" }).boundingBox();
  expect((open?.x ?? Number.POSITIVE_INFINITY) + (open?.width ?? 0)).toBeLessThanOrEqual(
    390,
  );
});

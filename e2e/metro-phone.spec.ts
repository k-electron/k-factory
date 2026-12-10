import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/** #95: the board is a Metro line: stops on a line, Ideas as chips beside them. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Dark mode" at Review, "Search" at Grill and "Offline" queued. */
async function board(page: Page): Promise<void> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const add = async (title: string, stageName?: string) => {
    const idea = await h.api<{ id: string }>(
      "POST",
      `/api/workspaces/${ws.body.id}/ideas`,
      {
        title,
      },
    );
    const stage = (await h.state()).stages.find((s) => s.name === stageName);
    if (stage) await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage.id });
  };
  await add("Dark mode", "Review");
  await add("Search", "Grill");
  await add("Offline");
  await page.goto(`${h.base}/w/${ws.body.id}`);
}

const stop = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

test("the stops run top to bottom, from the Idea queue through every Stage to Done", async ({
  page,
}) => {
  await board(page);
  const names = ["Idea queue", ...(await h.state()).stages.map((s) => s.name), "Done"];
  let above = -1;
  for (const name of names) {
    const box = await stop(page, name).boundingBox();
    expect(box, name).not.toBeNull();
    expect(box?.y ?? 0, name).toBeGreaterThan(above);
    above = box?.y ?? 0;
  }
  await expect(stop(page, "Review")).toContainText("1");
});

test("the whole line fits one phone screen, with no sideways scroll", async ({
  page,
}) => {
  await board(page);
  const viewport = page.viewportSize();
  const done = await stop(page, "Done").boundingBox();
  expect((done?.y ?? 0) + (done?.height ?? 0)).toBeLessThanOrEqual(viewport?.height ?? 0);
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(wide).toBe(false);
});

test("an Idea is a chip by its stop, with no menu, and tapping it opens its sheet", async ({
  page,
}) => {
  await board(page);
  const chip = stop(page, "Review").getByRole("button", { name: /Dark mode/ });
  await expect(chip).toContainText("Running");
  await expect(page.getByRole("button", { name: /^Actions for/ })).toHaveCount(0);
  await expect(page.getByRole("list", { name: /Routes$/ })).toHaveCount(0);
  await chip.click();
  await expect(page.getByRole("dialog")).toContainText("Review stage");
});

test("the line draws skips and back Routes as arcs, the back ones dashed", async ({
  page,
}) => {
  await board(page);
  const { stages } = await h.state();
  const index = new Map(stages.map((s, i) => [s.id, i]));
  const back = stages.flatMap((s) =>
    s.routes.filter(
      (r) =>
        r.toStageId !== null && (index.get(r.toStageId) ?? 0) < (index.get(s.id) ?? 0),
    ),
  );
  const lines = page.locator("[data-line-kind=back]");
  await expect(lines).toHaveCount(back.length);
  for (const line of await lines.all()) {
    await expect(line).toHaveAttribute("stroke-dasharray", /\d/);
  }
  await expect(page.locator("[data-line-kind=skip]").first()).toBeAttached();
});

test("the Idea queue still takes new Ideas, and Done stays folded with its count", async ({
  page,
}) => {
  await board(page);
  await stop(page, "Idea queue").getByPlaceholder("Drop an Idea").fill("Sync");
  await page.keyboard.press("Enter");
  await expect(
    stop(page, "Idea queue").getByRole("button", { name: /Sync/ }),
  ).toBeVisible();
  const { ideas } = await h.state();
  const dark = ideas.find((i) => i.title === "Search");
  await h.api("POST", `/api/ideas/${dark?.id}/finish`, { stopSessions: true });
  await expect(stop(page, "Done")).toContainText("1");
  await expect(stop(page, "Done").getByRole("button", { name: /Search/ })).toBeHidden();
  await stop(page, "Done").getByRole("button", { name: /Done/ }).click();
  await expect(stop(page, "Done").getByRole("button", { name: /Search/ })).toBeVisible();
});

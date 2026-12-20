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

/** A Workspace with "Dark mode" at Build, "Search" at Grill and "Offline" queued. */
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
  await add("Dark mode", "Build");
  await add("Search", "Grill");
  await add("Offline");
  await page.goto(`${h.base}/w/${ws.body.id}`);
}

const stop = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

test("a phone shows one Flow's line, its Stages top to bottom under the Idea queue", async ({
  page,
}) => {
  await board(page);
  const { stages, flows } = await h.state();
  const grill = flows.find((flow) => flow.name === "Grill");
  const names = [
    "Idea queue",
    ...(grill?.stageIds ?? []).map((id) => stages.find((s) => s.id === id)?.name ?? ""),
    "Done",
  ];
  let above = -1;
  for (const name of names) {
    const box = await stop(page, name).boundingBox();
    expect(box, name).not.toBeNull();
    expect(box?.y ?? 0, name).toBeGreaterThan(above);
    above = box?.y ?? 0;
  }
  await expect(stop(page, "Build")).toContainText("1");
  await expect(stop(page, "Chart")).toHaveCount(0);
});

test("the line picker names each Flow with its count, and switches lines", async ({
  page,
}) => {
  await board(page);
  const picker = page.getByRole("tablist", { name: "Flows" });
  // Only the Flow with work has a tab; every other Flow is a row under More (ticket 499).
  await expect(picker.getByRole("tab")).toHaveText([/Grill\s*2/]);
  await expect(picker.getByRole("tab", { name: /Grill/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("button", { name: "More Flows" }).click();
  await expect(page.getByRole("menuitem")).toHaveText([
    /Small\s*0/,
    /Wayfinder\s*0/,
    /Triage\s*0/,
    /Diagnose\s*0/,
    /Prototype\s*0/,
    /Research\s*0/,
    /Decide\s*0/,
  ]);
  await page.getByRole("menuitem", { name: /Wayfinder/ }).click();
  await expect(stop(page, "Chart")).toBeVisible();
  await expect(stop(page, "Grill")).toHaveCount(0);
  await expect(stop(page, "Idea queue")).toBeVisible();
});

test("an Idea's chip names its Flow, and the board opens on the Flow it moved to", async ({
  page,
}) => {
  await board(page);
  const chip = stop(page, "Grill").getByRole("button", { name: /Search/ });
  await expect(chip).toHaveAccessibleDescription(/Grill/);
  await chip.click();
  // The detour is one of Grill's fork options, taken by the one Button (#896).
  await page
    .getByRole("dialog")
    .getByRole("radio", { name: /^Too big: chart a map/ })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Too big: chart a map/ })
    .click();
  // The Move opens the terminal; Up goes to the Idea's sheet (ticket 400), and closing it shows
  // the board on the line it moved to.
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(
    page.getByRole("tablist", { name: "Flows" }).getByRole("tab", { name: /Wayfinder/ }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    stop(page, "Chart").getByRole("button", { name: /Search/ }),
  ).toHaveAccessibleDescription(/Wayfinder/);
});

test("the whole line fits one phone screen, with no sideways scroll", async ({
  page,
}) => {
  await board(page);
  const viewport = page.viewportSize();
  const done = await stop(page, "Done").boundingBox();
  expect((done?.y ?? 0) + (done?.height ?? 0)).toBeLessThanOrEqual(viewport?.height ?? 0);
  const wide = await page.evaluate(
    "document.documentElement.scrollWidth > document.documentElement.clientWidth",
  );
  expect(wide).toBe(false);
});

test("an Idea is a chip by its stop, with no menu, and tapping it opens its sheet", async ({
  page,
}) => {
  await board(page);
  const chip = stop(page, "Build").getByRole("button", { name: /Dark mode/ });
  await expect(chip).toContainText("Running");
  await expect(page.getByRole("button", { name: /^Actions for/ })).toHaveCount(0);
  await expect(page.getByRole("list", { name: /Routes$/ })).toHaveCount(0);
  await chip.click();
  await expect(page.getByRole("dialog")).toContainText("Build stage");
});

test("the line draws skips and back Routes within its Flow as arcs, the back ones dashed", async ({
  page,
}) => {
  // The default Grill line has no skip since small work moved to Implement (#100): add one.
  const before = await h.state();
  const grillStage = before.stages.find((s) => s.name === "Grill");
  const tickets = before.stages.find((s) => s.name === "Tickets");
  await h.api("POST", `/api/stages/${grillStage?.id}/routes`, {
    name: "Spec written",
    to: tickets?.id,
  });
  await board(page);
  const { stages, flows } = await h.state();
  const grill = flows.find((flow) => flow.name === "Grill")?.stageIds ?? [];
  const index = new Map(grill.map((id, i) => [id, i]));
  const back = stages
    .filter((s) => index.has(s.id))
    .flatMap((s) =>
      s.routes.filter(
        (r) =>
          r.toStageId !== null &&
          index.has(r.toStageId) &&
          (index.get(r.toStageId) ?? 0) < (index.get(s.id) ?? 0),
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

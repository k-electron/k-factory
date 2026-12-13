import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { hostNotice } from "./host.ts";

/**
 * Ticket 437 (Storyboards 14 and 15): a page notice under the TopBar is a flat band (design
 * language 1.5, 3.10): the page's full width, square ends, and a border only at its foot. The
 * room it covers is kept at the top of the page's scroll area (3.2), so a board's Flow tabs show
 * whole under the offer to set up Matt's skills.
 */
test.use({ viewport: { width: 390, height: 844 } });

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const OFFER = "Set up Matt's skills for this repo";

/** Puts `/setup-matt-pocock-skills` on the Host, so a new Workspace is offered it. */
function installSkill() {
  const path = join(h.claudeConfigDir, "skills", "setup-matt-pocock-skills", "SKILL.md");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, "---\nname: setup-matt-pocock-skills\n---\n");
}

async function newBoard(page: Page): Promise<void> {
  const { body } = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${body.id}`);
}

/** A notice's box and edges once it has slid into place. */
async function band(notice: Locator) {
  await expect(notice).toBeVisible();
  await notice.evaluate((element) =>
    Promise.all(element.getAnimations().map((each) => each.finished)),
  );
  return notice.evaluate((element) => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return {
      left: box.left,
      width: box.width,
      bottom: box.bottom,
      page: document.documentElement.clientWidth,
      radius: style.borderTopLeftRadius,
      borders: [
        style.borderTopWidth,
        style.borderRightWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
      ],
      shadow: style.boxShadow,
    };
  });
}

function expectFlatBand(drawn: Awaited<ReturnType<typeof band>>) {
  expect(drawn.left).toBe(0);
  expect(drawn.width).toBe(drawn.page);
  expect(drawn.radius).toBe("0px");
  expect(drawn.borders).toEqual(["0px", "0px", "1px", "0px"]);
  expect(drawn.shadow).toBe("none");
}

test("the offer on a new board is a flat band, and the Flow tabs show whole under it", async ({
  page,
}) => {
  installSkill();
  await newBoard(page);

  const drawn = await band(page.getByRole("status").filter({ hasText: OFFER }));

  expectFlatBand(drawn);
  const tabs = await page.getByRole("tablist").boundingBox();
  expect(tabs?.y ?? 0).toBeGreaterThanOrEqual(drawn.bottom);
});

test("the Host notice takes the same band", async ({ page }) => {
  await newBoard(page);
  await expect(page.getByRole("tablist")).toBeVisible();

  await h.down();

  expectFlatBand(await band(hostNotice(page)));
});

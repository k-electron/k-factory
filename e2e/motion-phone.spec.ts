import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * #127: Sheets and Dialogs open and close with Primer's timings and easing, and a Move carries
 * the Idea's chip from its old Stage to the new one. With reduced motion, nothing animates.
 */
let h: Harness;

/** Primer's motion (base.motion): open, close and hover. */
const PRIMER = {
  open: { duration: "0.3s", easing: "cubic-bezier(0.3, 0.8, 0.6, 1)" },
  close: { duration: "0.2s", easing: "cubic-bezier(0.7, 0.1, 0.75, 0.9)" },
  hover: "0.1s",
};

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // Records each chip a script animates, and each Sheet's animation as it opens and closes.
  await context.addInitScript(`
    window.__animated = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      window.__animated.push(this.getAttribute("aria-label"));
      return animate.apply(this, args);
    };
    window.__sheet = [];
    const note = (el) => {
      const style = getComputedStyle(el);
      window.__sheet.push({
        state: el.getAttribute("data-state"),
        duration: style.animationDuration,
        easing: style.animationTimingFunction,
      });
    };
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes") {
          if (record.target.getAttribute("data-slot") === "sheet-content") note(record.target);
          continue;
        }
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          const sheets = [node, ...node.querySelectorAll("*")];
          for (const el of sheets) if (el.getAttribute("data-slot") === "sheet-content") note(el);
        }
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
  `);
});

test.afterEach(async () => {
  await h.close();
});

async function board(page: Page) {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Faster sync",
    })
  ).body.id;
  const stage = (name: string) =>
    (h.state() as Promise<{ stages: { id: string; name: string }[] }>).then(
      (state) => state.stages.find((s) => s.name === name)?.id,
    );
  await h.api("POST", `/api/ideas/${idea}/moves`, { to: await stage("Grill") });
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Faster sync", exact: true });
  await expect(chip).toBeVisible();
  return {
    chip,
    move: async (to: string) =>
      h.api("POST", `/api/ideas/${idea}/moves`, { to: await stage(to) }),
  };
}

const sheetLog = (page: Page) =>
  page.evaluate<{ state: string; duration: string; easing: string }[]>("window.__sheet");
const animated = (page: Page) => page.evaluate<string[]>("window.__animated");

test("a Sheet opens and closes with Primer's timings, and controls use its hover timing", async ({
  page,
}) => {
  const { chip } = await board(page);
  expect(await chip.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe(
    PRIMER.hover,
  );

  await chip.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  const log = await sheetLog(page);
  expect(log.find((entry) => entry.state === "open")).toMatchObject(PRIMER.open);
  expect(log.find((entry) => entry.state === "closed")).toMatchObject(PRIMER.close);
});

test("a Move carries the chip to its new Stage", async ({ page }) => {
  const { move } = await board(page);
  await move("Spec");
  await expect(
    page.getByRole("region", { name: "Spec", exact: true }).getByRole("button", {
      name: "Faster sync",
      exact: true,
    }),
  ).toBeVisible();
  await expect.poll(() => animated(page)).toContain("Faster sync");
});

test("with reduced motion, a Sheet is open on its first frame and a Move is instant", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { chip, move } = await board(page);
  expect(await chip.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");

  await chip.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect((await sheetLog(page)).find((entry) => entry.state === "open")?.duration).toBe(
    "0s",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await move("Spec");
  await expect(
    page.getByRole("region", { name: "Spec", exact: true }).getByRole("button", {
      name: "Faster sync",
      exact: true,
    }),
  ).toBeVisible();
  expect(await animated(page)).toEqual([]);
});

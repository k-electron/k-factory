import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Issue 715: on a busy iPhone the sheet slid up, then showed one frame about 440 px below its
 * place, then rested. The sheet only rested once Base UI said the open had finished, which on a
 * busy phone comes after the slide has ended; in that gap the sheet still carried its slide's
 * transform and transition. It now rests in the frame its slide ends, whenever Base UI says so.
 * Here Base UI is made to say so late, as a busy WebKit does, by one more animation it waits on.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await context.addInitScript(`
    const real = Element.prototype.getAnimations;
    let late;
    Element.prototype.getAnimations = function (options) {
      const animations = real.call(this, options);
      if (this.getAttribute("data-slot") !== "drawer-popup") return animations;
      late ??= new Promise((done) => setTimeout(done, 600));
      return [
        ...animations,
        {
          effect: { getTiming: () => ({ duration: 600, iterations: 1 }) },
          finished: late,
          pending: false,
          playState: "running",
        },
      ];
    };
    // Whether the sheet had rested in the first frame after its slide ended.
    window.__restedAfterSlide = undefined;
    document.addEventListener("transitionend", (event) => {
      const sheet = event.target;
      if (event.propertyName !== "transform" || sheet.getAttribute?.("data-slot") !== "drawer-popup") return;
      requestAnimationFrame(() => {
        window.__restedAfterSlide ??= sheet.hasAttribute("data-rested");
      });
    }, true);
  `);
});

test.afterEach(async () => {
  await h.close();
});

test("the sheet rests in the frame its slide ends, though Base UI says the open finished later (issue 715)", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Search" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
  await expect
    .poll(() => page.evaluate<boolean | undefined>("window.__restedAfterSlide"))
    .toBe(true);
});

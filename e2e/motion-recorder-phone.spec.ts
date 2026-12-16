import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { recorded, recordMotion } from "./motion.ts";

/**
 * Issue 520: the motion recorder keeps a short CSS animation even when the browser tells of its
 * start only after it has ended, as WebKit on a busy runner does.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // As WebKit on a busy runner tells it: the fade has ended by the time its start is told. This
  // listener comes before the recorder's, so the recorder hears of a fade already gone.
  await context.addInitScript(() => {
    addEventListener(
      "animationstart",
      (event) => {
        const target = event.target as Element;
        if (target.getAttribute("data-slot") !== "recorder-fade") return;
        for (const animation of target.getAnimations()) animation.finish();
      },
      true,
    );
  });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

test("a fade that ends before its start is told is still recorded, with its timing", async ({
  page,
}) => {
  await page.goto(h.base);
  await page.evaluate(async () => {
    const style = document.createElement("style");
    style.textContent =
      "@keyframes recorder-fade { from { opacity: 0 } to { opacity: 1 } }";
    document.head.append(style);
    const faded = document.createElement("div");
    faded.setAttribute("data-slot", "recorder-fade");
    faded.style.animation = "recorder-fade 100ms ease-out 20ms";
    document.body.append(faded);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });

  await expect
    .poll(async () =>
      (await recorded(page)).filter((each) => each.on === "recorder-fade"),
    )
    .toEqual([
      expect.objectContaining({
        kind: "animation",
        properties: ["opacity"],
        durationMs: 100,
      }),
    ]);
});

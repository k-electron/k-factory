import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { placeholderHome, type Seed, seed } from "./docs-seed.ts";
import { chromiumOnly } from "./engines.ts";
import { showFlow } from "./flows.ts";

/**
 * Ticket 793: the README's walkthroughs, one on a phone and one on a desktop, of the main day:
 * Home, the board, an Idea dropped into the queue and started, its Prompt sent, a Waiting
 * Session's question read, and an Idea moved on by its Route. Every run walks it, so a step
 * that changes fails here; `pnpm docs:walkthroughs` records it (RECORD_WALKTHROUGH=1), with a
 * caption for each step and a mark where each tap lands, and turns the videos into
 * `docs/walkthroughs/<device>.webp` (scripts/walkthroughs.ts). Recorded on the build box only,
 * never in GitHub's CI, and never from the Host or a real Workspace.
 */
test.skip(
  process.platform !== "linux",
  "The walkthroughs are recorded on Linux only, where the docs' pictures are made",
);
test.describe.configure({ timeout: 120_000 });

type Device = "phone" | "desktop";

const RECORD = !!process.env.RECORD_WALKTHROUGH;
/** Where a recording leaves its video and when its first step began, for the script to trim. */
const RECORDINGS = resolve(".runtime/walkthroughs");

let h: Harness;

test.beforeEach(async () => {
  h = await startHarness({ webDir: resolve("dist/web") });
});

test.afterEach(async () => {
  await h.close();
});

test(
  "the main day can be walked through, as the README's walkthrough shows it",
  chromiumOnly("the walkthroughs are recorded in Chromium on a Pixel 7 and a desktop"),
  async ({ browser }, testInfo) => {
    const device = testInfo.project.name as Device;
    test.skip(device !== "phone" && device !== "desktop", "a phone and a desktop only");
    const use = testInfo.project.use;
    const viewport = use.viewport ?? { width: 1280, height: 800 };
    const scale = use.deviceScaleFactor ?? 1;
    // Chromium records the page at its CSS size, whatever the pixel density.
    const size = viewport;
    if (RECORD) rmSync(join(RECORDINGS, device), { recursive: true, force: true });
    const context: BrowserContext = await browser.newContext({
      viewport,
      deviceScaleFactor: scale,
      isMobile: use.isMobile,
      hasTouch: use.hasTouch,
      userAgent: use.userAgent,
      colorScheme: "light",
      extraHTTPHeaders: { "Tailscale-User-Login": LOGIN },
      ...(RECORD ? { recordVideo: { dir: join(RECORDINGS, device), size } } : {}),
    });
    // The video starts with the page, so the script trims what comes before the first step.
    const opened = Date.now();
    const page = await context.newPage();
    const ids = await seed(h);
    await placeholderHome(page, h);
    await page.goto(`${h.base}/`);
    await expect(page.getByRole("region", { name: "Needs you" })).toBeVisible();
    const started = Date.now();
    try {
      await walk(page, ids, device);
    } finally {
      // A read still in flight as the walk ends must not fail it when the context goes.
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await context.close();
      if (RECORD) {
        const video = await page.video()?.path();
        writeFileSync(
          join(RECORDINGS, `${device}.json`),
          JSON.stringify({ video, startSeconds: (started - opened) / 1000 }),
        );
      }
    }
  },
);

async function walk(page: Page, ids: Seed, device: Device) {
  await step(page, "Home: what needs you, across every Workspace");
  await tap(page, page.getByRole("button", { name: "alpha", exact: true }));

  await step(page, "A Workspace's board: the Idea queue, then each Flow's line");
  const field = page.getByPlaceholder("Drop an Idea…");
  await tap(page, field);
  await field.pressSequentially("Price alerts", { delay: RECORD ? 70 : 0 });
  await tap(page, page.getByRole("button", { name: "Add Idea" }));
  const chip = page.getByRole("button", { name: "Price alerts", exact: true });
  await expect(chip).toBeVisible();

  await step(page, "Its sheet: pick a Flow and start it");
  await tap(page, chip);
  const start = page.getByRole("dialog").getByRole("button", { name: /^Start Grill/ });
  await expect(start).toBeVisible();
  await pause(page);
  await tap(page, start);

  await step(page, "Its Session opens with the Stage's Prompt typed in, not sent");
  await expect(page.locator(".xterm-rows")).toContainText("Idea: Price alerts");
  await pause(page);
  if (device === "phone") {
    await tap(page, page.getByRole("button", { name: "Enter", exact: true }).first());
  } else {
    await tap(page, page.locator(".xterm"));
    await page.keyboard.press("Enter");
  }
  await step(page, "Sent: Claude Code is working on it");
  await pause(page);

  await page.goto(`${h.base}/w/${ids.alpha}`);
  if (device === "phone") await showFlow(page, "Grill");
  await step(page, "Share sheet waits for you: Answer opens its question");
  await tap(page, page.getByRole("button", { name: "Answer Share sheet" }));
  // The question shows in the terminal, and on a phone in the Reading view too once it has drawn.
  await expect(page.getByText("Where should Share sheet live?").first()).toBeVisible();
  await pause(page);

  await page.goto(`${h.base}/w/${ids.alpha}`);
  if (device === "phone") await showFlow(page, "Grill");
  await step(page, "Export to CSV is built: take its Route to Review");
  await tap(page, page.getByRole("button", { name: "Export to CSV", exact: true }));
  const review = page
    .getByRole("dialog")
    .getByRole("button", { name: /^Move to Review/ });
  await expect(review).toBeVisible();
  await pause(page);
  await tap(page, review);
  await expect(page).toHaveURL(/\/s\//);
  await step(page, "Its Session carries on at Review, its Prompt typed in");
  await pause(page, 2);
}

/** A beat for the viewer to read, while recording; none otherwise. */
async function pause(page: Page, beats = 1) {
  if (RECORD) await page.waitForTimeout(900 * beats);
}

/** Says what the next step does, in a caption along the top of the recording. */
async function step(page: Page, words: string) {
  if (!RECORD) return;
  await page.evaluate((text) => {
    let caption = document.getElementById("walkthrough-caption");
    if (!caption) {
      caption = document.createElement("div");
      caption.id = "walkthrough-caption";
      caption.setAttribute("aria-hidden", "true");
      Object.assign(caption.style, {
        position: "fixed",
        left: "50%",
        bottom: "104px",
        transform: "translateX(-50%)",
        maxWidth: "min(92vw, 640px)",
        padding: "10px 16px",
        borderRadius: "12px",
        background: "rgb(15 23 42 / 0.88)",
        color: "white",
        font: "600 15px/1.35 system-ui, sans-serif",
        textAlign: "center",
        boxShadow: "0 6px 24px rgb(15 23 42 / 0.35)",
        zIndex: "2147483647",
        pointerEvents: "none",
        transition: "opacity 200ms",
      });
      document.documentElement.append(caption);
    }
    caption.textContent = text;
  }, words);
  await pause(page, 1.4);
}

/** Taps or clicks the target, with a ring where it lands while recording. */
async function tap(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded({ timeout: 10_000 });
  if (RECORD) {
    const box = await target.boundingBox();
    if (box) {
      await page.evaluate(
        ({ x, y }) => {
          const ring = document.createElement("div");
          ring.setAttribute("aria-hidden", "true");
          Object.assign(ring.style, {
            position: "fixed",
            left: `${x - 22}px`,
            top: `${y - 22}px`,
            width: "44px",
            height: "44px",
            borderRadius: "50%",
            border: "3px solid #0969da",
            background: "rgb(9 105 218 / 0.25)",
            zIndex: "2147483647",
            pointerEvents: "none",
          });
          document.documentElement.append(ring);
          ring
            .animate(
              [
                { transform: "scale(0.6)", opacity: 1 },
                { transform: "scale(1.3)", opacity: 0 },
              ],
              { duration: 700, easing: "ease-out" },
            )
            .finished.then(() => ring.remove());
        },
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      );
      await page.waitForTimeout(350);
    }
  }
  if (await target.evaluate(() => matchMedia("(pointer: coarse)").matches))
    await target.tap({ timeout: 10_000 });
  else await target.click({ timeout: 10_000 });
}

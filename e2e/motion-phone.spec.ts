import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
} from "./motion.ts";

/**
 * #127: Sheets and Dialogs open and close with Primer's timings and easing, and a Move carries
 * the Idea's chip from its old Stage to the new one. Ticket 187: only transform, opacity and
 * colour move, and with reduced motion everything fades in place instead of cutting.
 */
let h: Harness;

/** Primer's motion (base.motion): open, close and hover. */
const PRIMER = {
  open: { duration: "0.3s", easing: "cubic-bezier(0.3, 0.8, 0.6, 1)" },
  close: { duration: "0.2s", easing: "cubic-bezier(0.7, 0.1, 0.75, 0.9)" },
  hover: "0.1s",
};

/** Ticket 849: a small anchored overlay snaps in on Primer's enter curve and out on its exit. */
const SNAP = {
  open: { duration: "0.15s", easing: PRIMER.open.easing },
  close: { duration: "0.1s", easing: PRIMER.close.easing },
};

interface Seen {
  slot: string;
  state: string;
  duration: string;
  easing: string;
  /** What the drawer's transition carries as it is noted. */
  property: string;
  /** Where the panel's top edge was as it appeared. */
  top: number;
}

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  // Records each Sheet and Dialog as it appears and as it opens or closes. A Dialog animates,
  // with Radix's open or closed state; the phone's sheet, a Base UI Drawer, transitions as it
  // starts or ends (ticket 404).
  await context.addInitScript(`
    const PANELS = [
      "drawer-popup",
      "dialog-content",
      "dropdown-menu-content",
      "select-content",
      "popover-content",
    ];
    window.__panels = [];
    const stateOf = (el) =>
      el.getAttribute("data-state") ??
      (el.hasAttribute("data-ending-style") ? "closed" : el.hasAttribute("data-open") ? "open" : null);
    const note = (el) => {
      const slot = el.getAttribute("data-slot");
      if (!PANELS.includes(slot)) return;
      const style = getComputedStyle(el);
      const drawer = slot === "drawer-popup";
      window.__panels.push({
        slot,
        state: stateOf(el),
        duration: drawer ? style.transitionDuration : style.animationDuration,
        easing: drawer ? style.transitionTimingFunction : style.animationTimingFunction,
        property: drawer ? style.transitionProperty : "",
        top: el.getBoundingClientRect().top,
      });
    };
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes") {
          note(record.target);
          continue;
        }
        for (const node of record.addedNodes) {
          if (node instanceof Element) [node, ...node.querySelectorAll("[data-slot]")].forEach(note);
        }
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state", "data-open", "data-ending-style"],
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
  const stage = async (name: string) =>
    (await h.state()).stages.find((s: { name: string }) => s.name === name)?.id;
  await h.api("POST", `/api/ideas/${idea}/moves`, { to: await stage("Grill") });
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Faster sync", exact: true });
  await expect(chip).toBeVisible();
  // The Move's sync to GitHub lands on its own time and takes the Sheet's Not synced yet line
  // away, which would read as the Sheet shifting as it opens.
  await expect(chip).not.toHaveAccessibleDescription(/Not synced yet/);
  return {
    chip,
    move: async (to: string) => {
      await h.api("POST", `/api/ideas/${idea}/moves`, { to: await stage(to) });
      await expect(
        page
          .getByRole("region", { name: to, exact: true })
          .getByRole("button", { name: "Faster sync", exact: true }),
      ).toBeVisible();
    },
  };
}

/** The board's first-draw animations still running: the line growing in, the Stops rising. */
const firstDrawRunning = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .map((each) => (each as CSSAnimation).animationName)
      .filter((name) => name === "decor-rise" || name === "decor-grow-y"),
  );
/** Waits for the board's first draw to end; a rise a re-render takes off ends as cancelled. */
const untilFirstDrawEnds = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((each) => {
          const name = (each as CSSAnimation).animationName;
          return name === "decor-rise" || name === "decor-grow-y";
        })
        .map((each) => each.finished.catch(() => undefined)),
    ),
  );
const panels = (page: Page, slot: string) =>
  page.evaluate<Seen[]>(`window.__panels.filter((seen) => seen.slot === "${slot}")`);
const scripted = async (page: Page) =>
  (await recorded(page)).filter((each) => each.kind === "script");
/**
 * How long a control's colour takes to change: each of its colour transitions' durations, one
 * if they agree. A chip's 1 px lift under a mouse runs at close (ticket 242); its colour stays at
 * hover.
 */
const transition = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).evaluate((el) => {
    const style = getComputedStyle(el);
    const properties = style.transitionProperty.split(", ");
    const durations = style.transitionDuration.split(", ");
    const colour = properties
      .map((property, index) => ({
        property,
        duration: durations[index % durations.length],
      }))
      .filter(({ property }) => /color$/.test(property))
      .map(({ duration }) => duration);
    return [...new Set(colour)].join(", ");
  });

test("a Sheet opens and closes with Primer's timings, and controls use its hover timing", async ({
  page,
}) => {
  const { chip } = await board(page);
  expect(await transition(page, "Faster sync")).toBe(PRIMER.hover);

  await chip.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  const seen = await panels(page, "drawer-popup");
  expect(seen.find((each) => each.state === "open")).toMatchObject(PRIMER.open);
  expect(seen.find((each) => each.state === "closed")).toMatchObject(PRIMER.close);
});

test("a Dialog opens and closes with Primer's timings", async ({ page }) => {
  await page.goto(h.base);
  await page.getByRole("button", { name: "New Workspace" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  const seen = await panels(page, "dialog-content");
  expect(seen.find((each) => each.state === "open")).toMatchObject(PRIMER.open);
  expect(seen.find((each) => each.state === "closed")).toMatchObject(PRIMER.close);
});

test("a menu, a Select's list and a Popover snap open and closed, quicker than a sheet", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  await page.getByRole("button", { name: "Show the design language" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Design" })).toBeVisible();
  const overlays = [
    {
      slot: "dropdown-menu-content",
      trigger: page.getByRole("button", { name: "More" }),
    },
    {
      slot: "select-content",
      trigger: page.locator('[data-slot="select-trigger"][aria-label="Stage"]'),
    },
    {
      slot: "popover-content",
      trigger: page.getByRole("button", { name: "Open a Popover" }),
    },
  ];
  for (const { slot, trigger } of overlays) {
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    const shown = page.locator(`[data-slot="${slot}"]`);
    await expect(shown).toBeVisible();
    // Read as it shows: Radix first draws a list out of view, before its animation applies.
    const opening = await shown.evaluate((el) => {
      const style = getComputedStyle(el);
      return { duration: style.animationDuration, easing: style.animationTimingFunction };
    });
    expect({ slot, ...opening }).toEqual({ slot, ...SNAP.open });
    await page.keyboard.press("Escape");
    await expect(shown).toBeHidden();
    const closing = (await panels(page, slot)).find((each) => each.state === "closed");
    expect(closing).toMatchObject(SNAP.close);
  }
});

test("a Move carries the chip down from Grill to Spec, moving only its transform", async ({
  page,
}) => {
  const { move } = await board(page);
  // The board's first draw has run, so the slide measured is the Move's alone (issue 558); a
  // Move during the draw-in has its own test below.
  await untilFirstDrawEnds(page);
  expect(await firstDrawRunning(page)).toEqual([]);
  await move("Spec");
  // The Stops it passes glide too (ticket 188); this is the chip's own slide.
  const chipSlides = async () =>
    (await scripted(page)).filter((each) => each.on === "Faster sync");
  await expect.poll(chipSlides).toHaveLength(1);
  const [slide] = await chipSlides();
  // On the phone the line runs down the screen, so the chip starts above where it lands.
  expect(slide?.from).toMatch(/^translate\(-?[\d.]+px, -[\d.]+px\)$/);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test(
  "a Move while the line still draws in carries the chip in one slide, whatever renders after it",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    // Everything that animates plays at a tenth of its speed, so the line's Stops are still
    // rising when the Move lands, and the renders that follow it (its Session, its sync) come
    // while they rise (#316).
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.1 });
    const { move } = await board(page);
    await move("Spec");
    const moved = page
      .getByRole("region", { name: "Spec", exact: true })
      .getByRole("button", { name: "Faster sync", exact: true });
    await expect(moved).toHaveAccessibleDescription(/Not synced yet/);
    await expect(moved).not.toHaveAccessibleDescription(/Not synced yet/);
    const chipSlides = (await scripted(page)).filter((each) => each.on === "Faster sync");
    expect(chipSlides).toHaveLength(1);
  },
);

test("opening and closing a Sheet moves only transform, opacity and colour, and shifts nothing", async ({
  page,
}) => {
  const { chip } = await board(page);
  const shift = await shiftDuring(page, async () => {
    await chip.click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  const blocked = await longestBlockDuring(page, async () => {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });
  test
    .info()
    .annotations.push({ type: "longest block (ms)", description: String(blocked) });
  expect(blocked).toBeLessThan(100);
  expect(await recorded(page)).not.toEqual([]);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("with reduced motion, a Sheet fades in place and a Move fades rather than slides", async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { chip, move } = await board(page);
  // A control's colour still changes at the hover timing: that is feedback, not movement.
  expect(await transition(page, "Faster sync")).toBe(PRIMER.hover);

  await chip.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  const first = (await panels(page, "drawer-popup"))[0];
  expect(first?.duration).toBe(PRIMER.close.duration);
  const settled = await sheet.evaluate((el) => el.getBoundingClientRect().top);
  expect(first?.top).toBeCloseTo(settled, 0);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  await move("Spec");
  const fade = async () =>
    (await scripted(page)).find((each) => each.on === "Faster sync");
  await expect.poll(fade).toMatchObject({ properties: ["opacity"] });

  const all = await recorded(page);
  // The phone's sheet and its overlay fade by transition (ticket 404), at close, and only fade.
  const DRAWER = ["drawer-popup", "drawer-overlay"];
  // The close is set to fade it, and only fade it. WebKit on a busy runner can skip running a
  // fade (issue 698), so the style is checked in both; Chromium must also run it.
  const closing = (await panels(page, "drawer-popup")).filter(
    (seen) => seen.state === "closed",
  );
  expect(closing).not.toEqual([]);
  for (const seen of closing)
    expect({ property: seen.property, duration: seen.duration }).toEqual({
      property: "opacity",
      duration: PRIMER.close.duration,
    });
  const sheetFades = all.filter((one) => DRAWER.includes(one.on));
  if (browserName === "chromium") expect(sheetFades).not.toEqual([]);
  for (const each of sheetFades)
    expect({ properties: each.properties, ms: each.durationMs }).toEqual({
      properties: ["opacity"],
      ms: 200,
    });
  // What still changes in place, a control's colour or a Switch thumb, takes the hover timing.
  for (const each of all.filter(
    (one) => one.kind === "transition" && !DRAWER.includes(one.on),
  ))
    expect({ on: each.on, ms: each.durationMs }).toEqual({ on: each.on, ms: 100 });
  const animations = all.filter((each) => each.kind !== "transition");
  expect(animations).not.toEqual([]);
  for (const each of animations) {
    expect({ on: each.on, properties: each.properties }).toEqual({
      on: each.on,
      properties: ["opacity"],
    });
    expect(each.durationMs).toBeGreaterThan(0);
  }
});

test(
  "a shift counts only what moves during the act, not a change drawn just before it (#494)",
  chromiumOnly("it reads layout shifts, which WebKit doesn't report"),
  async ({ page }) => {
    await page.setContent(
      `<div id="grows" style="height: 40px"></div><p style="height: 200px; margin: 0">Below</p>`,
    );
    const grow = () =>
      page.evaluate(() => {
        const grows = document.getElementById("grows") as HTMLElement;
        grows.style.height = `${grows.offsetHeight + 80}px`;
      });

    // Laid out now and drawn in the next frame, as a field that grew under typing is on a loaded
    // runner while the check starts.
    await page.evaluate(() =>
      requestAnimationFrame(() => {
        (document.getElementById("grows") as HTMLElement).style.height = "120px";
      }),
    );
    expect(await shiftDuring(page, async () => {}, 100), "drawn before the act").toBe(0);

    expect(await shiftDuring(page, grow, 100), "moved during the act").toBeGreaterThan(0);
  },
);

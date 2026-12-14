import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { longestBlockDuring, shiftDuring } from "./motion.ts";

/**
 * Ticket 189: pages move like pages. Every page change, Back included, runs one View
 * Transition that slides one way forward and the other way back, with the TopBar staying put; a
 * Move that opens a Session carries the Idea's name to the Session's title; the first load
 * shows the TopBar before the content; and the fonts' fallbacks take the fonts' room (design
 * language 1.6, rules 3, 5 and 9).
 */
let h: Harness;

/** What a View Transition saw: the names in each state, which way it went, how it animated. */
interface Seen {
  move: string | null;
  old: string[];
  new: string[];
  skipped?: boolean;
  animations?: { pseudo: string; frames: Keyframe[]; duration: number }[];
}

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // Records each View Transition the page starts: the names before and after its update, the
  // way it goes, and its animations once they run.
  await context.addInitScript(`
    window.__transitions = [];
    const named = () =>
      [...document.querySelectorAll("*")]
        .map((el) => getComputedStyle(el).viewTransitionName)
        .filter((name) => name && name !== "none");
    const start = Document.prototype.startViewTransition;
    if (start) {
      Document.prototype.startViewTransition = function (arg) {
        const update = typeof arg === "function" ? arg : arg && arg.update;
        const seen = {
          move: document.documentElement.getAttribute("data-page-move"),
          old: named(),
          new: [],
        };
        window.__transitions.push(seen);
        const transition = start.call(this, async () => {
          if (update) await update();
          seen.new = named();
        });
        transition.ready.then(
          () => {
            seen.animations = document.documentElement
              .getAnimations({ subtree: true })
              .filter((a) => String(a.effect && a.effect.pseudoElement).startsWith("::view-transition"))
              .map((a) => ({
                pseudo: a.effect.pseudoElement,
                frames: a.effect.getKeyframes(),
                duration: Number(a.effect.getComputedTiming().duration) || 0,
              }));
          },
          () => { seen.skipped = true; },
        );
        return transition;
      };
    }
  `);
});

test.afterEach(async () => {
  await h.close();
});

const transitions = (page: Page) => page.evaluate<Seen[]>("window.__transitions");

/** Runs `act`, then expects it to have run exactly one View Transition, and returns it. */
async function oneTransition(page: Page, act: () => Promise<void>): Promise<Seen> {
  const before = (await transitions(page)).length;
  await act();
  await expect.poll(async () => (await transitions(page)).length).toBe(before + 1);
  await expect
    .poll(async () => (await transitions(page))[before]?.animations)
    .toBeTruthy();
  // Nothing else starts once it has run.
  await page.waitForTimeout(400);
  const all = await transitions(page);
  expect(all).toHaveLength(before + 1);
  const seen = all[before] as Seen;
  expect(seen.skipped).toBeFalsy();
  return seen;
}

/** Whether the TopBar's group stays where it is through the transition. */
function topBarStaysPut(seen: Seen) {
  const group = seen.animations?.find(
    (each) => each.pseudo === "::view-transition-group(topbar)",
  );
  if (!group) return true;
  const transforms = new Set(group.frames.map((frame) => String(frame.transform)));
  return transforms.size <= 1;
}

/** Opens Home and waits for the first load's cross-fade to have run. */
async function openHome(page: Page, ws: { name: string }) {
  await page.goto(h.base);
  await expect(page.getByRole("button", { name: ws.name })).toBeVisible();
  await page.waitForTimeout(400);
}

/** A Workspace with "Dark mode" in its Idea queue. */
async function workspaceWithIdea() {
  const ws = await h.api<{ id: string; name: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  return { ws: ws.body, ideaId: idea.body.id };
}

test("Home to a Workspace and Back, then Settings to Design and Back: one transition each, the TopBar shared and staying put", async ({
  page,
}) => {
  const { ws } = await workspaceWithIdea();
  await openHome(page, ws);
  const home = page.getByRole("heading", { name: "k-factory" });

  const steps: [string, () => Promise<void>, string][] = [
    [
      "forward",
      async () => {
        await page.getByRole("button", { name: ws.name }).click();
        await expect(page).toHaveURL(`${h.base}/w/${ws.id}`);
      },
      "into the Workspace",
    ],
    [
      "back",
      async () => {
        await page.goBack();
        await expect(home).toBeVisible();
      },
      "the phone's Back to Home",
    ],
    [
      "forward",
      async () => {
        await page.getByRole("button", { name: "Settings" }).click();
        await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
      },
      "into Settings",
    ],
    [
      "forward",
      async () => {
        // The Design page's way in is on the k-factory tab, a step within Settings (ticket 359).
        await page.getByRole("tab", { name: "k-factory" }).click();
        await page.getByRole("button", { name: "Show the design language" }).click();
        await expect(page).toHaveURL(`${h.base}/settings/design`);
      },
      "into Design",
    ],
    [
      "back",
      async () => {
        await page.getByRole("button", { name: "Up", exact: true }).click();
        await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
      },
      "Up to Settings",
    ],
    [
      "back",
      async () => {
        await page.getByRole("button", { name: "Up", exact: true }).click();
        await expect(home).toBeVisible();
      },
      "Up to Home",
    ],
  ];
  for (const [way, act, what] of steps) {
    const seen = await oneTransition(page, act);
    expect(seen.move, what).toBe(way);
    expect(seen.old, what).toContain("topbar");
    expect(seen.new, what).toContain("topbar");
    expect(topBarStaysPut(seen), what).toBe(true);
  }
});

test("a tap that changes page while the first load still fades away runs its transition, one TopBar shared", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  // The first load's cover, fading away over the page with a TopBar of its own (issue 556).
  const cover = page.locator('[inert] [data-slot="topbar"]');
  await expect(cover).toHaveCount(1);
  const seen = await oneTransition(page, async () => {
    await page.getByRole("button", { name: "Show the design language" }).click();
    await expect(page).toHaveURL(`${h.base}/settings/design`);
  });
  expect(seen.move).toBe("forward");
  expect(seen.old.filter((name) => name === "topbar")).toEqual(["topbar"]);
  expect(topBarStaysPut(seen)).toBe(true);
});

test("a Back taken while a page change is still starting lands where the address says", async ({
  page,
}) => {
  const { ws } = await workspaceWithIdea();
  await openHome(page, ws);
  // Forward and straight back, before the first change has drawn its first frame.
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('button[aria-label="Settings"]')?.click();
    history.back();
  });
  await expect(page).toHaveURL(`${h.base}/`);
  await page.waitForTimeout(800);
  await expect(page.getByRole("button", { name: ws.name })).toBeVisible();
});

test("opening and closing an Idea's sheet is not a page change, so it runs no transition", async ({
  page,
}) => {
  const { ws } = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${ws.id}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toBeVisible();
  await page.waitForTimeout(400);
  const loaded = (await transitions(page)).length;
  await chip.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(400);
  expect(await transitions(page)).toHaveLength(loaded);
});

test("where the browser animated a swipe back itself, the page changes without another", async ({
  page,
}) => {
  const { ws } = await workspaceWithIdea();
  await openHome(page, ws);
  const loaded = (await transitions(page)).length;
  // What a swipe back leaves the page: the entry changed and a popstate that says the browser
  // already showed it.
  await page.evaluate((path) => {
    history.pushState(null, "", path);
    dispatchEvent(new PopStateEvent("popstate", { hasUAVisualTransition: true }));
  }, `/w/${ws.id}`);
  await expect(page.getByRole("heading", { name: ws.name })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await transitions(page)).toHaveLength(loaded);
});

test("a Move that opens a Session is one transition: the Idea's name becomes the Session's title, and nothing shifts", async ({
  page,
}) => {
  const { ws } = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${ws.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const start = page.getByRole("dialog").getByRole("button", { name: "Start Grill" });
  await expect(start).toBeVisible();
  await page.waitForTimeout(400);
  // The state is read late, as on a busy Host, so the Session's page opens before the state has
  // its Session and must name it and keep its layout as the state arrives.
  await page.route("**/api/state", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  let seen: Seen | undefined;
  const shift = await shiftDuring(
    page,
    async () => {
      seen = await oneTransition(page, async () => {
        await start.click();
        await expect(page).toHaveURL(/\/s\//);
      });
    },
    2500,
  );
  expect(seen?.move).toBe("forward");
  expect(seen?.old).toContain("idea-title");
  expect(seen?.new).toContain("idea-title");
  expect(seen?.new).toContain("topbar");
  await expect(page.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  expect(shift).toBeLessThan(0.001);
});

test("a page change keeps the main thread free", async ({ page }) => {
  const { ws } = await workspaceWithIdea();
  await openHome(page, ws);
  const blocked = await longestBlockDuring(page, async () => {
    await page.getByRole("button", { name: ws.name }).click();
    await expect(page).toHaveURL(`${h.base}/w/${ws.id}`);
  });
  test
    .info()
    .annotations.push({ type: "longest block (ms)", description: String(blocked) });
  expect(blocked).toBeLessThan(100);
});

test("the first load shows the TopBar at once, then the content fading in at open, with no layout shift", async ({
  page,
}) => {
  const { ws } = await workspaceWithIdea();
  await page.addInitScript(() => {
    const w = window as unknown as { __shift: number };
    w.__shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        w.__shift += (entry as unknown as { value: number }).value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  // The state is held back, as a slow first read would be.
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/state", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`${h.base}/w/${ws.id}`);
  const bar = page.getByRole("banner");
  await expect(bar).toBeVisible();
  const before = await bar.boundingBox();
  // Nothing in the content's space under a second, then a Skeleton (design language 3.3).
  const skeleton = page.locator('[data-slot="skeleton"]').first();
  await expect(skeleton).toBeHidden();
  await expect(skeleton).toBeVisible({ timeout: 2000 });
  // How long what lies over the content while it waits takes to fade away, as the content
  // fades in beneath it.
  await page.evaluate(() => {
    const w = window as unknown as { __fades: string[] };
    w.__fades = [];
    const waiting = document.querySelector("header")?.parentElement;
    waiting?.addEventListener("animationstart", (event) => {
      if (event.target === waiting)
        w.__fades.push(getComputedStyle(waiting).animationDuration);
    });
  });
  release();
  await expect(page.getByRole("heading", { name: ws.name })).toBeVisible();
  await page.waitForTimeout(600);
  expect(await bar.boundingBox()).toEqual(before);
  // The content fades in at `open` (design language 1.6, rule 9).
  expect(
    await page.evaluate(() => (window as unknown as { __fades: string[] }).__fades),
  ).toEqual(["0.3s"]);
  expect(
    await page.evaluate(() => (window as unknown as { __shift: number }).__shift),
  ).toBeLessThan(0.001);
});

test("the fonts are preloaded, and each fallback takes its font's room", async ({
  page,
}) => {
  await page.goto(h.base);
  await expect(page.getByRole("heading", { name: "k-factory" })).toBeVisible();
  const preloaded = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="font"]')].map(
      (link) => link.href,
    ),
  );
  expect(preloaded.some((href) => /geist/i.test(href))).toBe(true);
  expect(preloaded.some((href) => /MonaspaceNeon-Regular/.test(href))).toBe(true);

  const sizes = await page.evaluate(async () => {
    await document.fonts.load('16px "Geist Variable"');
    await document.fonts.load('16px "Monaspace Neon"');
    const text =
      "Pages move like pages: the TopBar stays put while the board slides in, 0123456789.";
    const measure = (family: string) => {
      const span = document.createElement("span");
      // Large, so rounding each glyph to the pixel doesn't swamp the comparison.
      span.style.cssText = `font: 100px/normal ${family}; white-space: nowrap; position: absolute;`;
      span.textContent = text;
      document.body.append(span);
      const { width, height } = span.getBoundingClientRect();
      span.remove();
      return { width, height };
    };
    const style = getComputedStyle(document.body);
    return {
      family: style.fontFamily,
      geist: measure('"Geist Variable"'),
      geistFallback: measure('"Geist Fallback"'),
      mono: measure('"Monaspace Neon"'),
      monoFallback: measure('"Monaspace Fallback"'),
    };
  });
  // Chromium quotes a family name with a space in it, WebKit doesn't: the same list either way.
  expect(sizes.family.replaceAll('"', "")).toMatch(/^Geist Variable, Geist Fallback\b/);
  // Within 1% of the width: a proportional font's width ratio varies a little with the text.
  expect(Math.abs(sizes.geistFallback.width / sizes.geist.width - 1)).toBeLessThan(0.01);
  expect(Math.abs(sizes.geistFallback.height - sizes.geist.height)).toBeLessThanOrEqual(
    1,
  );
  expect(Math.abs(sizes.monoFallback.width / sizes.mono.width - 1)).toBeLessThan(0.01);
  expect(Math.abs(sizes.monoFallback.height - sizes.mono.height)).toBeLessThanOrEqual(1);
});

test("the incoming page's content rises 8 px into place on the reveal curve, and comes down on Back", async ({
  page,
}) => {
  // Ticket 249 (design language 1.6 rule 5, the `reveal` token): as a page crosses over, its
  // content rises into place, Stripe's way, while the TopBar stays put.
  const { ws } = await workspaceWithIdea();
  await openHome(page, ws);
  const incoming = (seen: Seen) =>
    seen.animations?.find((each) => each.pseudo === "::view-transition-new(root)");

  const forward = await oneTransition(page, async () => {
    await page.getByRole("button", { name: ws.name }).click();
    await expect(page).toHaveURL(`${h.base}/w/${ws.id}`);
  });
  const rising = incoming(forward);
  expect(rising?.duration).toBe(450);
  expect(String(rising?.frames[0]?.transform)).toMatch(/, 8px\)$/);
  expect(String(rising?.frames[0]?.opacity)).toBe("0");
  expect(topBarStaysPut(forward)).toBe(true);

  const back = await oneTransition(page, async () => {
    await page.goBack();
    await expect(page.getByRole("heading", { name: "k-factory" })).toBeVisible();
  });
  const coming = incoming(back);
  expect(coming?.duration).toBe(450);
  expect(String(coming?.frames[0]?.transform)).toMatch(/, -8px\)$/);
  expect(topBarStaysPut(back)).toBe(true);
});

test("with reduced motion, a page change fades in place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { ws } = await workspaceWithIdea();
  await openHome(page, ws);
  const seen = await oneTransition(page, async () => {
    await page.getByRole("button", { name: ws.name }).click();
    await expect(page).toHaveURL(`${h.base}/w/${ws.id}`);
  });
  const images = (seen.animations ?? []).filter((each) =>
    /^::view-transition-(old|new)/.test(each.pseudo),
  );
  expect(images.length).toBeGreaterThan(0);
  for (const image of images) {
    expect(image.duration).toBe(200);
    const properties = new Set(
      image.frames.flatMap((frame) =>
        Object.keys(frame).filter(
          (key) => !["offset", "easing", "composite", "computedOffset"].includes(key),
        ),
      ),
    );
    expect([...properties], image.pseudo).toEqual(["opacity"]);
  }
  expect(topBarStaysPut(seen)).toBe(true);
});

test("picking Dark on the Design page cross-fades it in one View Transition: only opacity, nothing shifts, and a fade at close under reduced motion", async ({
  page,
}) => {
  // Issue 398 (design language 1.6, rules 6 and 8): a theme switch cross-fades, never cuts.
  await page.goto(`${h.base}/settings/design`);
  await expect(page.getByRole("heading", { level: 1, name: "Design" })).toBeVisible();
  await page.waitForTimeout(400);
  const shownIn = page.getByRole("radiogroup", { name: "Shown in" });
  for (const [scheme, reduced] of [
    ["Dark", false],
    ["Light", true],
  ] as const) {
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    const current = (await shownIn.getByRole("radio", { name: "Dark" }).isChecked())
      ? "Dark"
      : "Light";
    // Start from the other scheme, so each pick is a switch.
    if (current === scheme)
      await shownIn
        .getByRole("radio", { name: scheme === "Dark" ? "Light" : "Dark" })
        .click();
    await page.waitForTimeout(400);
    let seen: Seen | undefined;
    const shift = await shiftDuring(page, async () => {
      seen = await oneTransition(page, () =>
        shownIn.getByRole("radio", { name: scheme }).click(),
      );
    });
    expect(seen?.move, scheme).toBeNull();
    const pictures = (seen?.animations ?? []).filter((each) =>
      /::view-transition-(?:old|new)\(root\)/.test(each.pseudo),
    );
    expect(pictures.map((each) => each.pseudo).sort(), scheme).toEqual([
      "::view-transition-new(root)",
      "::view-transition-old(root)",
    ]);
    for (const each of pictures) {
      const moved = new Set(
        each.frames.flatMap((frame) =>
          Object.keys(frame).filter(
            (key) => !["offset", "easing", "composite", "computedOffset"].includes(key),
          ),
        ),
      );
      expect([...moved], `${scheme} ${each.pseudo}`).toEqual(["opacity"]);
    }
    const duration = (pseudo: string) =>
      pictures.find((each) => each.pseudo === pseudo)?.duration;
    expect(duration("::view-transition-old(root)"), scheme).toBe(200);
    expect(duration("::view-transition-new(root)"), scheme).toBe(reduced ? 200 : 300);
    expect(shift, scheme).toBeLessThan(0.001);
  }
});

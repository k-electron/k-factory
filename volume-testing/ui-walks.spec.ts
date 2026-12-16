/**
 * Random walks on a phone: long-press drags of Idea chips onto any stop of any line (the
 * Idea's own Routes or not), quick swipes, drops in empty space, drags started while the board
 * still moves, taps and Back, and Moves made by another Device meanwhile. After each step: no
 * page error and no 5xx, and the board shows exactly what the server holds.
 * UI_WALKS walks of UI_STEPS steps, seed UI_SEED + walk index; findings go to OUT.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import type { AppState } from "../src/shared/api.ts";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";

const WALKS = Number(process.env.UI_WALKS ?? 4);
const STEPS = Number(process.env.UI_STEPS ?? 20);
const SEED = Number(process.env.UI_SEED ?? 1);
const OUT = process.env.OUT ?? "/tmp/ui-walks";

function rng(seed: number) {
  let x = seed * 2654435761 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 1_000_000) / 1_000_000;
  };
}

async function touch(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
}

async function settle(h: Harness, mark: (s: string) => void = () => {}) {
  let last = "";
  let same = 0;
  for (let i = 0; i < 200 && same < 3; i++) {
    await pause(100);
    if (i % 20 === 19)
      mark(
        `  settle ${i}: in flight ${JSON.stringify(
          h
            .ghCalls()
            .filter((c) => c.status === undefined)
            .map((c) => c.args.slice(0, 4)),
        )}`,
      );
    if ((await h.ghCalls()).some((c) => c.status === undefined)) {
      same = 0;
      continue;
    }
    const s = JSON.stringify(
      (await h.state()).ideas.map((i) => [i.id, i.stageId, i.flowId, i.doneAt]),
    );
    same = s === last ? same + 1 : 0;
    last = s;
  }
}

/** What the visible line draws: each chip's Idea and the stop it sits at. */
async function drawn(page: Page) {
  return page.evaluate(() => {
    const panel =
      [...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')].find(
        (p) => !p.hidden && p.offsetParent !== null,
      ) ?? document.body;
    const out: { idea: string; stop: string | null }[] = [];
    for (const chip of panel.querySelectorAll<HTMLElement>("[data-idea]")) {
      if (chip.closest("[data-dragged-chip]") || chip.closest("[data-glide-ghost]"))
        continue;
      const section = chip.closest("section[aria-label]");
      out.push({
        idea: chip.dataset.idea ?? "",
        stop: section?.querySelector<HTMLElement>("[data-stop]")?.dataset.stop ?? null,
      });
    }
    return out;
  });
}

for (let walk = 0; walk < WALKS; walk++) {
  test(`UI walk ${SEED + walk}`, async ({ page, context }) => {
    const seed = SEED + walk;
    const rand = rng(seed);
    const pickOf = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)] as T;
    const h = await startHarness({ webDir: resolve("dist/web") });
    await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
    const log: string[] = [];
    mkdirSync(OUT, { recursive: true });
    const mark = (what: string) =>
      appendFileSync(
        `${OUT}/progress-${seed}.txt`,
        `${new Date().toISOString()} ${what}\n`,
      );
    const push = log.push.bind(log);
    log.push = (...lines: string[]) => {
      for (const line of lines) mark(line);
      return push(...lines);
    };
    const findings: { step: number; kind: string; detail: string; log: string[] }[] = [];
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/Failed to load resource/.test(m.text()))
        errors.push(`console ${m.text()}`);
    });
    page.on("response", (r) => {
      if (r.status() >= 500)
        errors.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
    });
    try {
      const ws = (
        await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
      ).body;
      const s0 = await h.state();
      const stageId = (n: string) => s0.stages.find((s) => s.name === n)?.id;
      for (const [title, at] of [
        ["Dark mode", null],
        ["Faster sync", "Grill"],
        ["Login bug", "Review"],
        ["Offline", "Research"],
        ["Tidy", null],
      ] as const) {
        const idea = (
          await h.api<{ id: string }>("POST", `/api/workspaces/${ws.id}/ideas`, { title })
        ).body;
        if (at) await h.api("POST", `/api/ideas/${idea.id}/moves`, { to: stageId(at) });
      }
      await settle(h);
      const board = `${h.base}/w/${ws.id}`;
      await page.goto(board);
      const send = await touch(page);

      const back = async () => {
        for (let i = 0; i < 3; i++) {
          // A drop that asks (Finish with a running Session): answer it one way or another.
          const asks = page.getByRole("alertdialog");
          if (await asks.count()) {
            const buttons = await asks.getByRole("button").all();
            const b = pickOf(buttons);
            log.push(`answer ${await b.textContent()}`);
            await b.click();
            await settle(h);
          }
          if (await page.getByRole("dialog").count()) {
            mark("  escape a dialog");
            await page.keyboard.press("Escape");
          }
          if (!page.url().startsWith(board)) await page.goto(board);
          await pause(150);
        }
        await expect(page.getByRole("tablist", { name: "Flows" })).toBeVisible();
      };

      for (let step = 0; step < STEPS; step++) {
        await back();
        const tabs = page.getByRole("tablist", { name: "Flows" }).getByRole("tab");
        const n = await tabs.count();
        if (n > 0 && rand() < 0.4) await tabs.nth(Math.floor(rand() * n)).click();
        await pause(rand() < 0.5 ? 0 : 400); // sometimes while the line still draws in
        const chips = await page
          .locator('[role="tabpanel"] [data-idea], [aria-label="Idea queue"] [data-idea]')
          .filter({ visible: true })
          .all();
        const stops = await page
          .locator('[role="tabpanel"] [data-stop], [aria-label="Idea queue"] [data-stop]')
          .filter({ visible: true })
          .all();
        const roll = rand();
        const box = async (l: (typeof chips)[number]) => {
          // A chip or stop that moved since the list was read is gone: no wait for it to come back.
          const b = await l.boundingBox({ timeout: 1000 }).catch(() => null);
          return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
        };
        const drag = async (holdMs: number, frac = 1) => {
          if (!chips.length || !stops.length) return;
          const chip = pickOf(chips);
          const stop = pickOf(stops);
          const a = await box(chip);
          const b = await box(stop);
          if (!a || !b) return;
          const named = (l: typeof chip) =>
            l.textContent({ timeout: 1000 }).catch(() => "?");
          log.push(
            `${step} drag ${await chip.getAttribute("aria-label", { timeout: 1000 }).catch(() => "?")} -> ${await named(stop)} hold ${holdMs} frac ${frac}`,
          );
          await send("touchStart", a.x, a.y);
          await page.waitForTimeout(holdMs);
          for (let i = 1; i <= 12; i++)
            await send(
              "touchMove",
              a.x + ((b.x - a.x) * i * frac) / 12,
              a.y + ((b.y - a.y) * i * frac) / 12,
            );
          await send("touchEnd", a.x + (b.x - a.x) * frac, a.y + (b.y - a.y) * frac);
          mark("  touch ended");
        };
        if (roll < 0.45) await drag(600);
        else if (roll < 0.55)
          await drag(0); // a swipe: nothing moves
        else if (roll < 0.62)
          await drag(600, 0.5); // let go between stops
        else if (roll < 0.72) {
          await drag(600);
          await drag(600); // the next drag before the first has landed
        } else if (roll < 0.8 && chips.length) {
          const chip = pickOf(chips);
          log.push(
            `${step} tap ${await chip.getAttribute("aria-label", { timeout: 1000 }).catch(() => "?")} then back`,
          );
          await chip.tap({ timeout: 2000 }).catch(() => {});
          await pause(rand() * 300);
          await page.goBack();
        } else if (roll < 0.9) {
          // Another Device moves an Idea while this one shows the board, then a drag.
          const st = await h.state();
          const idea = pickOf(
            st.ideas.filter((i) => i.workspaceId === ws.id && !i.doneAt),
          );
          const to = pickOf([null, ...st.stages.map((s) => s.id)]);
          log.push(
            `${step} api move ${idea?.title} -> ${st.stages.find((s) => s.id === to)?.name ?? "queue"}`,
          );
          if (idea) void h.api("POST", `/api/ideas/${idea.id}/moves`, { to });
          await drag(600);
        } else {
          log.push(`${step} reload`);
          await page.reload();
        }
        const t0 = Date.now();
        await settle(h, mark);
        mark("  settled");
        const t1 = Date.now();
        await back();
        log.push(`  settle ${t1 - t0} ms, back ${Date.now() - t1} ms`);
        await pause(800); // the board's glide
        const state: AppState = await h.state();
        const shown = await drawn(page);
        const tab = await page
          .getByRole("tablist", { name: "Flows" })
          .getByRole("tab", { selected: true })
          .first()
          .textContent()
          .catch(() => null);
        const flow = state.flows.find((f) => tab?.startsWith(f.name));
        const want = state.ideas
          .filter(
            (i) =>
              i.workspaceId === ws.id &&
              i.doneAt === null &&
              i.stageId !== null &&
              flow &&
              i.flowId === flow.id,
          )
          .map((i) => ({ idea: i.id, stop: i.stageId }))
          .sort((x, y) => x.idea.localeCompare(y.idea));
        // The Done stop lists finished Ideas: each must be done; every other stop must match its Stage.
        const got = shown
          .filter((c) => c.stop !== null && c.stop !== "__done")
          .sort((x, y) => x.idea.localeCompare(y.idea));
        for (const chip of shown.filter((c) => c.stop === "__done"))
          if (!state.ideas.find((i) => i.id === chip.idea)?.doneAt)
            findings.push({
              step,
              kind: "done-not-done",
              detail: chip.idea,
              log: log.slice(-8),
            });
        const name = (id: string) => state.ideas.find((i) => i.id === id)?.title;
        if (flow && JSON.stringify(want) !== JSON.stringify(got))
          findings.push({
            step,
            kind: "board-differs",
            detail: `${flow.name}: want ${JSON.stringify(want.map((w) => [name(w.idea), w.stop]))} got ${JSON.stringify(got.map((g) => [name(g.idea), g.stop]))}`,
            log: log.slice(-8),
          });
        if (errors.length)
          findings.push({
            step,
            kind: "error",
            detail: errors.splice(0).join(" | ").slice(0, 1500),
            log: log.slice(-8),
          });
        if (findings.length > 5) break;
      }
    } finally {
      mkdirSync(OUT, { recursive: true });
      writeFileSync(
        `${OUT}/ui-${seed}.json`,
        JSON.stringify({ seed, steps: STEPS, findings, log }, null, 1),
      );
      await h.close();
    }
  });
}

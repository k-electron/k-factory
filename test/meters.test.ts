import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * Ticket 166: Claude Code's status line feeds k-factory each Session's context fill and the
 * plan's usage. The stand-in runs the `statusLine` command as Claude Code does: at start and
 * after each reply, each reply 16,000 tokens, 10% of its auto-compact window.
 */
let h: Harness;
let workspace: Workspace;
beforeEach(async () => {
  h = await startHarness();
  workspace = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
});
afterEach(async () => {
  await h.close();
});

/** Opens a Grill Session for a new Idea and waits until its Claude Code is ready. */
async function openSession(title = "T"): Promise<string> {
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${workspace.id}/ideas`, { title })
  ).body;
  const grill = (await h.state()).stages[0];
  const { sessionId } = (
    await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
      to: grill?.id,
    })
  ).body;
  await eventually(async () => expect(await h.screen(sessionId)).toContain("/grill"));
  return sessionId;
}

/** Sends a line and waits for its reply, after which the status line has run. */
async function reply(sessionId: string, line: string): Promise<void> {
  await h.send(sessionId, line);
  await eventually(async () =>
    expect(await h.screen(sessionId)).toContain(`got: ${line}`),
  );
}

const contextOf = async (sessionId: string) =>
  (await h.state()).sessions.find((session) => session.id === sessionId)?.context;

/** The plan's windows the stand-in reports from its next reply on. */
function rateLimits(fiveHour: number, sevenDay: number, resetsAt: number): void {
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: fiveHour, resets_at: resetsAt },
      seven_day: { used_percentage: sevenDay, resets_at: resetsAt + 86_400 },
    }),
  );
}

const inAnHour = () => Math.floor(Date.now() / 1000) + 3600;

/** Holds the status line's clock at this second, so each reading from now on shares it. */
function holdTheSecond(): void {
  writeFileSync(
    join(h.root, "claude-log", "status-line-second"),
    String(Math.floor(Date.now() / 1000)),
  );
}

test("before any reading, a Session's context is empty, not 0", async () => {
  const id = await openSession();
  // The status line has run once, before any reply: Claude Code sends null percentages.
  await eventually(() => expect(h.launches()[0]?.statusLineInput).not.toBe(""));
  await pause(500);
  expect(await contextOf(id)).toBeNull();
});

test("a Session's context reading reaches the app state, and changes after the next reply", async () => {
  const id = await openSession();
  const before = Date.now();
  await reply(id, "first");
  await eventually(async () =>
    expect(await contextOf(id)).toMatchObject({
      usedPercentage: 10,
      tokens: 16_000,
      windowSize: 200_000,
    }),
  );
  const first = await contextOf(id);
  expect(first?.readAt).toBeGreaterThanOrEqual(Math.floor(before / 1000) * 1000);
  await reply(id, "second");
  await eventually(async () =>
    expect(await contextOf(id)).toMatchObject({ usedPercentage: 20, tokens: 32_000 }),
  );
});

test("the Owner's own status line command still prints, with the same input", async () => {
  const seen = join(h.root, "owner-saw.json");
  writeFileSync(
    join(h.claudeConfigDir, "settings.json"),
    JSON.stringify({
      statusLine: {
        type: "command",
        command: `cat > '${seen}'; printf "owner's line"`,
      },
    }),
  );
  const id = await openSession();
  await reply(id, "hello");
  await eventually(() => {
    const [launch] = h.launches();
    expect(launch?.statusLineOutput).toBe("owner's line".repeat(2));
    expect(readFileSync(seen, "utf8")).toBe(launch?.statusLineInput);
  });
  // k-factory still has its reading.
  await eventually(async () =>
    expect(await contextOf(id)).toMatchObject({ tokens: 16_000 }),
  );
});

test("the Workspace's own status line wins over the Owner's, as in Claude Code", async () => {
  writeFileSync(
    join(h.claudeConfigDir, "settings.json"),
    JSON.stringify({ statusLine: { type: "command", command: "printf user" } }),
  );
  mkdirSync(join(h.project, ".claude"));
  writeFileSync(
    join(h.project, ".claude", "settings.json"),
    JSON.stringify({ statusLine: { type: "command", command: "printf project" } }),
  );
  await openSession();
  await eventually(() => expect(h.launches()[0]?.statusLineOutput).toBe("project"));
});

test("with no status line of the Owner's, the status line prints nothing", async () => {
  const id = await openSession();
  await reply(id, "hello");
  await eventually(async () =>
    expect(await contextOf(id)).toMatchObject({ tokens: 16_000 }),
  );
  expect(h.launches()[0]?.statusLineOutput).toBe("");
});

test("plan usage is the newest reading across Sessions, and survives a restart and the Session ending", async () => {
  const resetsAt = inAnHour();
  const first = await openSession("First");
  const second = await openSession("Second");
  expect((await h.state()).plan).toEqual({
    fiveHour: null,
    sevenDay: null,
    readAt: null,
    limited: null,
  });

  // Readings carry the second they were taken; one in the same second is still newer.
  holdTheSecond();
  rateLimits(40, 70, resetsAt);
  await reply(first, "first");
  await eventually(async () =>
    expect((await h.state()).plan).toMatchObject({
      fiveHour: { usedPercentage: 40, resetsAt: resetsAt * 1000 },
      sevenDay: { usedPercentage: 70, resetsAt: (resetsAt + 86_400) * 1000 },
    }),
  );
  rateLimits(62, 80, resetsAt);
  await reply(second, "second");
  await eventually(async () =>
    expect((await h.state()).plan.fiveHour?.usedPercentage).toBe(62),
  );
  // The first Session's older reading, still in its pane, doesn't win back.
  await pause(600);
  expect((await h.state()).plan.fiveHour?.usedPercentage).toBe(62);
  expect((await h.state()).plan.readAt).not.toBeNull();

  expect((await h.api("DELETE", `/api/sessions/${second}`)).status).toBe(204);
  await pause(600);
  expect((await h.state()).plan.fiveHour?.usedPercentage).toBe(62);

  await h.restart({ reboot: true });
  expect((await h.state()).plan).toMatchObject({
    fiveHour: { usedPercentage: 62 },
    sevenDay: { usedPercentage: 80 },
  });
});

test("a rate-limit stop marks the plan limited until its reset time", async () => {
  const resetsAt = inAnHour();
  const id = await openSession();
  rateLimits(100, 85, resetsAt);
  await reply(id, "hello");
  await eventually(async () =>
    expect((await h.state()).plan.fiveHour?.usedPercentage).toBe(100),
  );
  expect((await h.state()).plan.limited).toBeNull();

  await reply(id, "/rate-limit");
  await eventually(async () =>
    expect((await h.state()).plan.limited).toEqual({ until: resetsAt * 1000 }),
  );
  // It holds across a restart, until the reset.
  await h.restart();
  expect((await h.state()).plan.limited).toEqual({ until: resetsAt * 1000 });
});

test("a stop on the rate limit goes by the newest reading, even one in the same second", async () => {
  const fiveHourResets = inAnHour();
  const id = await openSession();
  holdTheSecond();
  rateLimits(100, 85, fiveHourResets);
  await reply(id, "hello");
  await eventually(async () =>
    expect((await h.state()).plan.fiveHour?.usedPercentage).toBe(100),
  );
  // The week fills in the same second: it is the window the stop waits on now.
  rateLimits(30, 100, fiveHourResets);
  await reply(id, "again");
  await eventually(async () =>
    expect((await h.state()).plan.sevenDay?.usedPercentage).toBe(100),
  );
  await reply(id, "/rate-limit");
  await eventually(async () =>
    expect((await h.state()).plan.limited).toEqual({
      until: (fiveHourResets + 86_400) * 1000,
    }),
  );
});

test("the plan is no longer limited once its reset time passes", async () => {
  // Room for the Session's replies on a busy runner before the window resets (issue 493).
  const resetsAt = Math.floor(Date.now() / 1000) + 6;
  const id = await openSession();
  rateLimits(100, 85, resetsAt);
  await reply(id, "hello");
  await reply(id, "/rate-limit");
  await eventually(async () =>
    expect((await h.state()).plan.limited).toEqual({ until: resetsAt * 1000 }),
  );
  await eventually(async () => expect((await h.state()).plan.limited).toBeNull(), 10_000);
});

test("a kept plan window is gone once it resets, as Claude Code drops it", async () => {
  // Room for the Session's reply on a busy runner before the window resets (issue 493).
  const resetsAt = Math.floor(Date.now() / 1000) + 6;
  const id = await openSession();
  rateLimits(50, 60, resetsAt);
  await reply(id, "hello");
  await eventually(async () =>
    expect((await h.state()).plan.fiveHour?.usedPercentage).toBe(50),
  );
  // With tmux gone, only the kept reading is left.
  await h.restart({ reboot: true });
  await eventually(async () => {
    const { plan } = await h.state();
    expect(plan.fiveHour).toBeNull();
    expect(plan.sevenDay?.usedPercentage).toBe(60);
  }, 10_000);
});

import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #128: an Idea's Tickets and History are shadcn's own Item rows. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Tickets and History as shadcn rows", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Dark mode",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const tokens = addIssue(h.project, {
    title: "Write colour tokens",
    labels: [],
    state: "closed",
  });
  const sw = addIssue(h.project, { title: "Add a theme switch", labels: [] });
  const fonts = addIssue(h.project, { title: "Self-host the fonts", labels: [] });
  const docs = addIssue(h.project, {
    title: "Document the setting for every Device, with a note on following the phone",
    labels: [],
    blockedBy: [sw, fonts],
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [tokens, sw, fonts, docs];
  });
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  await h.api("POST", `/api/ideas/${body.id}/moves`, { to: grill?.id });
  await page.goto(`${h.base}/w/${ws}`);

  await chapter(page, "shadcn's own rows", "Tickets and History on an Idea");
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const list = page.getByRole("dialog").getByRole("list", { name: "Tickets" });
  await expect(list.getByRole("listitem")).toHaveCount(4);
  await list.scrollIntoViewIfNeeded();
  await spotlight(list, "Each Ticket is a shadcn Item: done, open, and waiting");
  await spotlight(
    list.getByRole("listitem").nth(3),
    "A long title and everything it waits on show in full",
  );
  const history = page.getByRole("region", { name: "History" });
  await history.scrollIntoViewIfNeeded();
  await spotlight(history, "The History's Moves and Sessions are Items too");
});

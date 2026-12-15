import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 659 on the phone: an open Ticket with no open blocker has Build on its row, which opens
 * a fresh Session at Build with `/implement #<ticket>` typed in; the Session's row names it.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("Build on a Ticket's row opens its own Session, named on the Session's row", async ({
  page,
}) => {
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
  const docs = addIssue(h.project, {
    title: "Document the setting",
    labels: [],
    blockedBy: [sw],
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [tokens, sw, docs];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  const build = (await h.state()).stages.find((stage) => stage.name === "Build")?.id;
  await h.api("POST", `/api/ideas/${body.id}/moves`, { to: build });
  await eventually(() => expect(h.launches()).toHaveLength(1));

  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const items = page
    .getByRole("dialog")
    .getByRole("list", { name: "Tickets" })
    .getByRole("listitem");
  await expect(items).toHaveCount(3);
  // Only the open Ticket with no open blocker can be built.
  await expect(items.nth(0).getByRole("button", { name: /^Build/ })).toHaveCount(0);
  await expect(items.nth(2).getByRole("button", { name: /^Build/ })).toHaveCount(0);
  const press = items.nth(1).getByRole("button", { name: `Build #${sw}` });
  await expect(press).toBeVisible();
  const box = await press.boundingBox();
  expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);

  await press.click();
  await expect(page).toHaveURL(/\/s\//);
  const pastes = await eventually(() => {
    const got = h.launches()[1]?.pastes ?? [];
    expect(got).toHaveLength(1);
    return got;
  });
  expect(pastes[0]).toBe(`/implement #${sw}`);

  await page.goto(`${h.base}/w/${ws}/i/${body.id}`);
  await expect(
    page.getByRole("dialog").getByText(new RegExp(`Session at Build for Ticket #${sw}`)),
  ).toBeVisible();
});

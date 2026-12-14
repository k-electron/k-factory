import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("the screens use the glossary's words", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill?.id });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Search" });

  // Home: the Workspace card counts the Idea queue and the Pipeline.
  await page.goto(h.base);
  await expect(page.getByText("1 in the Idea queue · 1 on the Pipeline")).toBeVisible();

  // The Workspace: the add field.
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await expect(page.getByLabel("New Idea")).toHaveAttribute(
    "placeholder",
    "Drop an Idea…",
  );

  // The Idea's sheet: its Issue, its notes hint and the Session policy.
  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  // The Issue field is one level down, behind its row's Change (ticket 256).
  await sheet.getByRole("button", { name: "Change the Issue" }).click();
  await expect(sheet.getByLabel("Issue", { exact: true })).toBeVisible();
  await expect(sheet.getByLabel("Issue", { exact: true })).toHaveAttribute(
    "placeholder",
    "Opened when the Idea is added",
  );
  await expect(sheet.getByLabel("Notes")).toHaveAttribute(
    "placeholder",
    "Anything Claude should know",
  );
  // Opening a Session by hand folds away (ticket 257).
  await sheet.getByRole("button", { name: "Open a Session at Grill…" }).click();
  await expect(sheet.getByText("Session policy", { exact: true })).toBeVisible();
  await sheet.getByRole("radio", { name: "Continue" }).click();
  await expect(
    sheet.getByRole("radio", { name: "Continue" }),
  ).toHaveAccessibleDescription(
    /^Carries on (in the running Session|the Idea's last conversation)/,
  );
  await expect(sheet.getByText(/\bagent\b|\bresume/i)).toHaveCount(0);
});

test("a Stage's Session policy is labelled as such in Settings", async ({ page }) => {
  await page.goto(`${h.base}/settings`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: /^Spec / })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Spec" }).getByRole("radiogroup", {
      name: "Session policy",
    }),
  ).toBeVisible();
});

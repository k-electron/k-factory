import type { Locator, Page } from "@playwright/test";

/**
 * Where a page says it can't reach the Host (ticket 171), for the specs and the demos alike.
 * The notice is the band under the TopBar that the Owner sees; the announcement is the one
 * status region that tells a screen reader, mounted from the start and filled as the Host is
 * lost.
 */
export const hostNotice = (page: Page): Locator =>
  page.locator('[data-slot="alert"]').filter({ hasText: "Can't reach the Host" });

export const hostAnnouncement = (page: Page): Locator =>
  page.getByRole("status").filter({ hasText: "Can't reach the Host" });

/** The Home page's first Workspace, which stays shown under the notice. */
export const firstWorkspace = (page: Page): Locator =>
  page.getByText("alpha", { exact: true });

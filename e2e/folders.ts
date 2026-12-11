import type { Locator } from "@playwright/test";

/**
 * The New Workspace dialog's folder picker (ticket 7, design language 3.11), for the specs: its
 * breadcrumbs, the folders it lists, and a way to tap down through them.
 */
export const breadcrumbs = (dialog: Locator): Locator =>
  dialog.getByRole("navigation", { name: "Folder" });

/** The folder shown, which is the one picked: the breadcrumbs' last step. */
export const folderShown = (dialog: Locator): Locator =>
  breadcrumbs(dialog).locator('[aria-current="page"]');

export const folderRows = (dialog: Locator): Locator =>
  dialog.getByRole("list", { name: "Folders" });

export const folderRow = (dialog: Locator, name: string): Locator =>
  folderRows(dialog).getByRole("button", { name, exact: true });

/** Taps each folder in turn, from the one shown, waiting for each to open. */
export async function pickFolder(dialog: Locator, ...names: string[]): Promise<void> {
  for (const name of names) {
    await folderRow(dialog, name).click();
    await folderShown(dialog).filter({ hasText: name }).waitFor();
  }
}

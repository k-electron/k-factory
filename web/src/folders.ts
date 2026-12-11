/** The folder picker's own logic, with no DOM (ticket 7, design language 3.11). */
import type { FolderListing, Workspace } from "../../src/shared/api.ts";

/** A Workspace as the picker sees it: the folder it has, and its name to mark that folder by. */
export type WorkspaceFolder = Pick<Workspace, "name" | "folder">;

/** One step of the path from Home down to the folder shown. */
export interface Crumb {
  name: string;
  path: string;
}

/**
 * The steps from Home down to the folder `listing` shows: Home itself, then each folder below
 * it. Every path the server answers is under its root, so the steps are the root's own path
 * followed by the rest, one folder at a time.
 */
export function crumbs(listing: FolderListing): Crumb[] {
  const rest = listing.path.slice(listing.root.length).split("/").filter(Boolean);
  return [
    { name: "Home", path: listing.root },
    ...rest.map((name, index) => ({
      name,
      path: [listing.root, ...rest.slice(0, index + 1)].join("/"),
    })),
  ];
}

/** The folders in `listing` whose names hold `filter`, ignoring case. */
export function filtered(
  listing: FolderListing,
  filter: string,
): FolderListing["folders"] {
  const wanted = filter.trim().toLocaleLowerCase();
  return listing.folders.filter((folder) =>
    folder.name.toLocaleLowerCase().includes(wanted),
  );
}

/** The Workspace whose folder is `path`, if one has it. */
export function workspaceAt(
  workspaces: readonly WorkspaceFolder[],
  path: string,
): string | undefined {
  return workspaces.find((workspace) => workspace.folder === path)?.name;
}

/** The last folder's name in `path`, as the Workspace's name until the Owner types one. */
export function folderName(path: string): string {
  return path.split("/").filter(Boolean).at(-1) ?? path;
}

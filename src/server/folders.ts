import { statSync } from "node:fs";

/** Whether `path` is a folder on the Host. A Workspace whose folder isn't is Missing. */
export function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

import { existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { FolderListing } from "../shared/api.ts";
import { NotFound, Refused } from "./store.ts";

/** What a refusal says when a Workspace's folder isn't there. */
export const FOLDER_MISSING = "The Workspace's folder is missing";

/** Whether `path` is a folder on the Host. A Workspace whose folder isn't is Missing. */
export function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Whether `path` is a git repo: it holds `.git`, a folder in a clone or a file in a worktree
 * (ticket 261). Only looked for, never read.
 */
function isRepo(path: string): boolean {
  return existsSync(join(path, ".git"));
}

const OUTSIDE = "Only folders in your home folder on the Host can be picked";

/**
 * The Host's folders under one root, Home, for picking a Workspace's folder (ticket 7, ADR 0042).
 * Nothing above or beside the root is listed or even looked at: a path is checked as written
 * before the disk is touched, then again once its links are followed, so neither `..` nor a link
 * under Home that leads out of it reaches the rest of the Host.
 */
export class FolderBrowser {
  /** The root as the Owner knows it, which every path answered is written under. */
  private readonly root: string;
  /** The root with its own links followed, as the disk has it. */
  private readonly realRoot: string;

  constructor(root: string) {
    this.root = resolve(root);
    this.realRoot = realpathSync(this.root);
  }

  /**
   * The folders in `path`, which must be absolute and under the root. Refuses (RangeError) any
   * other path, and a link that leads out of the root; a folder that isn't there is NotFound.
   */
  list(path: string): FolderListing {
    if (!isAbsolute(path) || !within(this.root, resolve(path)))
      throw new RangeError(OUTSIDE);
    const real = realPath(resolve(path));
    if (real === undefined || !isFolder(real)) {
      throw new NotFound("That folder isn't on the Host");
    }
    if (!within(this.realRoot, real)) throw new RangeError(OUTSIDE);
    const folder = this.known(real);
    const folders = entries(real)
      .filter((entry) => !entry.name.startsWith("."))
      .flatMap((entry) => {
        // A folder in a folder under the root is under it too. A link is followed, and kept
        // only if it leads to a folder that is.
        if (entry.isDirectory())
          return [
            {
              name: entry.name,
              path: join(folder, entry.name),
              repo: isRepo(join(real, entry.name)),
            },
          ];
        if (!entry.isSymbolicLink()) return [];
        const target = realPath(join(real, entry.name));
        return target !== undefined && within(this.realRoot, target) && isFolder(target)
          ? [{ name: entry.name, path: this.known(target), repo: isRepo(target) }]
          : [];
      })
      .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    return {
      path: folder,
      root: this.root,
      repo: isRepo(real),
      ...(folder === this.root ? {} : { parent: dirname(folder) }),
      folders,
    };
  }

  /**
   * Where the picker opens: the folder that holds the newest Workspace, when that is under the
   * root and still there, or else the root.
   */
  start(newestFolder: string | undefined): FolderListing {
    if (newestFolder !== undefined) {
      try {
        return this.list(dirname(newestFolder));
      } catch {
        // Gone, unreadable or outside the root: open at the root instead.
      }
    }
    return this.list(this.root);
  }

  /** A real path under the root, written under the root as the Owner knows it. */
  private known(real: string): string {
    const rest = relative(this.realRoot, real);
    return rest === "" ? this.root : join(this.root, rest);
  }
}

/** `path` with its links followed, or undefined when it isn't there. */
function realPath(path: string): string | undefined {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
}

/** What a folder holds. A folder the Host won't let k-factory read is refused, saying so. */
function entries(folder: string) {
  try {
    return readdirSync(folder, { withFileTypes: true });
  } catch {
    throw new Refused("The Host won't let k-factory read that folder");
  }
}

/** Whether `path` is `root` or inside it. Both are absolute and resolved. */
function within(root: string, path: string): boolean {
  return path === root || path.startsWith(root.endsWith(sep) ? root : root + sep);
}

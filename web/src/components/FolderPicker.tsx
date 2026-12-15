import { CircleAlert, Folder, FolderGit2 } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { FolderListing } from "../../../src/shared/api.ts";
import { failureMessage } from "../action";
import { api } from "../api";
import { crumbs, filtered, type WorkspaceFolder, workspaceAt } from "../folders";
import { useSpinnerDue } from "../hooks";

/** What the picker has shown: a listing, or why the folder couldn't be read. */
type Read = { listing: FolderListing } | { error: string };

/** The folder the picker shows, which is the one picked, and whether it is a git repo. */
export interface PickedFolder {
  path: string;
  repo: boolean;
}

/**
 * Picks a folder on the Host under Home, one folder at a time (ticket 7, design language 3.11).
 * It opens where the server says, beside the newest Workspace or at Home. The folder shown is the
 * one picked, reported through `onPick` with whether it is a git repo (ticket 261); Home itself is
 * never picked, so it reports undefined there and while nothing is shown.
 */
export function FolderPicker({
  workspaces,
  onPick,
  className,
}: {
  workspaces: readonly WorkspaceFolder[];
  onPick: (folder: PickedFolder | undefined) => void;
  className?: string;
}) {
  // Undefined until the Owner moves: where the server opens the picker. Each try is a new
  // request, so Retry reads the same folder again.
  const [request, setRequest] = useState<{ target?: string }>({});
  const [answered, setAnswered] = useState<{ request: object; read: Read }>();
  useEffect(() => {
    let current = true;
    api.listFolders(request.target).then(
      (listing) => current && setAnswered({ request, read: { listing } }),
      (caught: unknown) =>
        current && setAnswered({ request, read: { error: failureMessage(caught) } }),
    );
    return () => {
      current = false;
    };
  }, [request]);
  // The last answer stays until the next one lands, so a quick move shows no gap.
  const read = answered?.read;
  const settled = answered?.request === request;
  const spinnerDue = useSpinnerDue(!settled);

  // Only a folder whose listing has landed is picked: the one being left is not.
  const listing = read && "listing" in read ? read.listing : undefined;
  const picked =
    settled && listing && listing.path !== listing.root ? listing.path : undefined;
  const repo = listing?.repo ?? false;
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    pick.current(picked === undefined ? undefined : { path: picked, repo });
  }, [picked, repo]);

  return (
    <FolderView
      className={className}
      read={read}
      waiting={spinnerDue}
      workspaces={workspaces}
      onGo={(target) => setRequest({ target })}
      onRetry={() => setRequest({ ...request })}
    />
  );
}

/**
 * The picker as drawn, from what it has read: the breadcrumbs, the filter and the folders, in a
 * region of their own so moving between folders shifts nothing (design language 1.6, rule 3).
 */
export function FolderView({
  read,
  waiting = false,
  workspaces,
  onGo,
  onRetry,
  className,
}: {
  read: Read | undefined;
  /** A move has taken over a second: a Spinner stands where the folders go. */
  waiting?: boolean;
  workspaces: readonly WorkspaceFolder[];
  onGo: (folder: string) => void;
  onRetry: () => void;
  className?: string;
}) {
  const listing = read && "listing" in read ? read.listing : undefined;
  const [filter, setFilter] = useState("");
  const filterId = useId();
  // The filter is for the folder it was typed in.
  const shown = listing?.path;
  useEffect(() => {
    if (shown !== undefined) setFilter("");
  }, [shown]);

  return (
    <div className={cn("flex min-h-0 flex-col gap-2", className)}>
      <Crumbs listing={listing} onGo={onGo} />
      <Field orientation="horizontal" className="gap-2">
        <FieldLabel htmlFor={filterId} className="flex-none">
          Filter
        </FieldLabel>
        <Input
          id={filterId}
          placeholder="Folder name"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </Field>
      {/* The rows are a well in the Dialog, keeping their border (Storyboard 14, ticket 356). */}
      <div
        data-slot="folder-rows"
        className="min-h-0 flex-1 overflow-y-auto rounded-md border bg-shade-inset md:h-72 md:flex-none"
      >
        {read && "error" in read ? (
          <Alert variant="destructive" role="alert" className="m-2 w-auto">
            <CircleAlert />
            <AlertTitle>Couldn't read this folder</AlertTitle>
            <AlertDescription>
              <p>{read.error}. Retry, or go back up by a folder above.</p>
              <Button
                variant="outline"
                className="mt-2 pointer-coarse:h-11"
                onClick={onRetry}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : waiting ? (
          <div className="flex h-full min-h-24 items-center justify-center">
            <Spinner />
          </div>
        ) : listing ? (
          <Folders
            key={listing.path}
            listing={listing}
            filter={filter}
            workspaces={workspaces}
            onGo={onGo}
          />
        ) : null}
      </div>
    </div>
  );
}

/**
 * The path from Home to the folder shown, on one line that scrolls sideways, so a deep folder
 * pushes nothing down. Each folder above the one shown is a tap back up to it.
 */
function Crumbs({
  listing,
  onGo,
}: {
  listing: FolderListing | undefined;
  onGo: (folder: string) => void;
}) {
  const steps = listing ? crumbs(listing) : [];
  const line = useRef<HTMLOListElement>(null);
  // The folder shown is at the end; keep it in view.
  useLayoutEffect(() => {
    const element = line.current;
    if (element && listing) element.scrollLeft = element.scrollWidth;
  }, [listing]);
  return (
    <Breadcrumb aria-label="Folder">
      <BreadcrumbList
        ref={line}
        className="h-11 flex-nowrap overflow-x-auto whitespace-nowrap pointer-fine:h-9 sm:gap-1.5"
      >
        {steps.map((step, index) => (
          <BreadcrumbItem key={step.path}>
            {index > 0 && <BreadcrumbSeparator className="list-none" />}
            {index === steps.length - 1 ? (
              <BreadcrumbPage className="px-1 font-medium">{step.name}</BreadcrumbPage>
            ) : (
              <BreadcrumbLink asChild>
                <button
                  type="button"
                  className="flex h-11 items-center rounded-sm px-1 pointer-fine:h-9"
                  onClick={() => onGo(step.path)}
                >
                  {step.name}
                </button>
              </BreadcrumbLink>
            )}
          </BreadcrumbItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/**
 * The folder's folders, each a row that goes in, a git repo's with its own icon; it fades in as
 * it lands (1.6, rule 9).
 */
function Folders({
  listing,
  filter,
  workspaces,
  onGo,
}: {
  listing: FolderListing;
  filter: string;
  workspaces: readonly WorkspaceFolder[];
  onGo: (folder: string) => void;
}) {
  const id = useId();
  const folders = filtered(listing, filter);
  const name = crumbs(listing).at(-1)?.name;
  return (
    <div className="animate-in fade-in-0 p-1 duration-(--motion-open-duration) ease-(--motion-open-easing)">
      {folders.length === 0 ? (
        <p className="p-3 text-muted-foreground text-sm">
          {listing.folders.length === 0
            ? `No folders in ${name}.`
            : `No folders here match “${filter.trim()}”.`}
        </p>
      ) : (
        <ul aria-label="Folders" className="flex flex-col">
          {folders.map((folder, index) => {
            const workspace = workspaceAt(workspaces, folder.path);
            const mark = `${id}-${index}`;
            const repoMark = `${id}-${index}-repo`;
            const described = [
              workspace === undefined ? undefined : mark,
              folder.repo ? repoMark : undefined,
            ]
              .filter(Boolean)
              .join(" ");
            const Icon = folder.repo ? FolderGit2 : Folder;
            return (
              <li key={folder.path}>
                <Item
                  asChild
                  size="sm"
                  className="h-11 w-full flex-nowrap gap-2 px-2 py-0 text-left hover:bg-accent/50 pointer-fine:h-9"
                >
                  <button
                    type="button"
                    aria-label={folder.name}
                    aria-describedby={described || undefined}
                    onClick={() => onGo(folder.path)}
                  >
                    {/* A repo's own icon, so the project folders stand out (ticket 261). */}
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                    {folder.repo && (
                      <span id={repoMark} className="sr-only">
                        git repo
                      </span>
                    )}
                    {workspace !== undefined && (
                      <Badge
                        id={mark}
                        variant="secondary"
                        className="max-w-[50%] truncate"
                      >
                        <span className="sr-only">Workspace </span>
                        {workspace}
                      </Badge>
                    )}
                  </button>
                </Item>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

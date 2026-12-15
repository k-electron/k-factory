import { type FormEvent, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAction } from "../action";
import { api } from "../api";
import { folderName, type WorkspaceFolder } from "../folders";
import { Callout } from "./Callout";
import { FolderPicker, type PickedFolder } from "./FolderPicker";
import { HostButton } from "./HostWait";

/**
 * Creates a Workspace for a folder picked from the Host's folders under Home (ticket 7, design
 * language 3.11). On a phone it fills the screen, so the folders get its height. Create names the
 * folder, and a folder that isn't a git repo says so under it (ticket 261).
 */
export function NewWorkspaceDialog({
  open,
  onOpenChange,
  onCreated,
  workspaces,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (workspaceId: string) => void;
  /** The Workspaces there are, whose folders the picker marks with their names. */
  workspaces: readonly WorkspaceFolder[];
}) {
  const [picked, setPicked] = useState<PickedFolder>();
  const folder = picked?.path;
  const [name, setName] = useState("");
  const creating = useAction();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (folder === undefined) return;
    await creating.run(async () => {
      const created = await api.createWorkspace(folder, name);
      setName("");
      onCreated(created.id);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // Nothing takes the focus by itself, so a phone's keyboard stays down (3.11).
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        className="max-md:top-0 max-md:left-0 max-md:flex max-md:h-dvh max-md:max-w-none max-md:translate-none max-md:flex-col max-md:rounded-none max-md:border-0 max-md:p-4 max-md:pt-[max(--spacing(4),env(safe-area-inset-top))] max-md:pb-[max(--spacing(4),env(safe-area-inset-bottom))]"
      >
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-4">
          <DialogHeader>
            <DialogTitle>New Workspace</DialogTitle>
            <DialogDescription>
              A Workspace is a project folder in your home folder on the Host.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="min-h-0 flex-1 gap-4">
            <FieldSet className="min-h-0 min-w-0 flex-1 gap-2">
              <FieldLegend variant="label" className="mb-0">
                Folder
              </FieldLegend>
              <FieldDescription>
                Go into the project's folder. The one shown is picked.
              </FieldDescription>
              {open && (
                <FolderPicker
                  className="flex-1"
                  workspaces={workspaces}
                  onPick={(next) => {
                    setPicked(next);
                    creating.clear();
                  }}
                />
              )}
            </FieldSet>
            <Field>
              <FieldLabel htmlFor="workspace-name">Name</FieldLabel>
              <Input
                id="workspace-name"
                placeholder={
                  folder === undefined ? "The folder's name" : folderName(folder)
                }
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter className="flex-col items-stretch gap-2 sm:flex-col sm:items-end">
            <Callout error={creating.error}>
              <HostButton
                type="submit"
                busy={creating.busy}
                disabled={folder === undefined}
              >
                {createWords(folder, name)}
              </HostButton>
            </Callout>
            {/* A plain folder is allowed, so Create stays on; the line says what it lacks. Its
                one line is kept while empty, so moving between folders shifts nothing (1.6). */}
            <p className="h-5 truncate text-muted-foreground text-sm sm:text-right">
              {picked !== undefined &&
                !picked.repo &&
                `${folderName(picked.path)} isn't a git repo; Issues need one.`}
            </p>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Create's words name the Workspace it makes, where it is pressed (ticket 261): the Name typed,
 * else the folder's name. Before a folder is picked, it says what it makes.
 */
export function createWords(folder: string | undefined, name: string): string {
  if (folder === undefined) return "Create Workspace";
  return `Create “${name.trim() || folderName(folder)}”`;
}

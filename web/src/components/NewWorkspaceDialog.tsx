import { type FormEvent, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAction } from "../action";
import { api } from "../api";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";

export function NewWorkspaceDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (workspaceId: string) => void;
}) {
  const [folder, setFolder] = useState("");
  const [name, setName] = useState("");
  const creating = useAction();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await creating.run(async () => {
      const created = await api.createWorkspace(folder, name);
      setFolder("");
      setName("");
      onCreated(created.id);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>New Workspace</DialogTitle>
            <DialogDescription>
              A Workspace is a project folder on your Mac.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="workspace-folder">Folder</FieldLabel>
              <Input
                id="workspace-folder"
                placeholder="~/code/my-project"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={folder}
                onChange={(event) => setFolder(event.target.value)}
                required
              />
              <FieldDescription>
                A path on the Mac. ~ is your home folder.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="workspace-name">Name</FieldLabel>
              <Input
                id="workspace-name"
                placeholder="The folder's name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Callout error={creating.error}>
              <HostButton type="submit" disabled={creating.busy || folder.trim() === ""}>
                Create Workspace
              </HostButton>
            </Callout>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

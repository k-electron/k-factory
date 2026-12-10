import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAction } from "../action";
import { type AppState, api, type Workspace } from "../api";
import { navigate } from "../route";
import { AppSheetBody, AppSheetContent } from "./AppSheet";
import { ErrorAlert } from "./ErrorAlert";
import { LaunchOptionFields } from "./LaunchOptionFields";

/**
 * A Workspace's own settings: its name, its overrides of the Stages' Launch options, delete.
 * Each change that fails says why beside its own field (ticket 170).
 */
export function WorkspaceSettingsSheet({
  state,
  workspace,
  open,
  onOpenChange,
}: {
  state: AppState;
  workspace: Workspace;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState(workspace.name);
  useEffect(() => setName(workspace.name), [workspace.name]);
  const renaming = useAction();
  const deleting = useAction();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <AppSheetContent>
        <SheetHeader>
          <SheetTitle>Workspace settings</SheetTitle>
          <SheetDescription className="font-mono text-xs">
            {workspace.folder}
          </SheetDescription>
        </SheetHeader>
        <AppSheetBody>
          <Field>
            <FieldLabel htmlFor="workspace-rename">Name</FieldLabel>
            <Input
              id="workspace-rename"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() =>
                name.trim() &&
                name !== workspace.name &&
                void renaming.run(() => api.renameWorkspace(workspace.id, name))
              }
            />
            <ErrorAlert error={renaming.error} />
          </Field>
          <Separator />
          <FieldSet>
            <FieldLegend>Launch options for this Workspace</FieldLegend>
            <FieldDescription>
              Each option follows the global Pipeline unless you set it here. Running
              Sessions keep the options they started with.
            </FieldDescription>
            <FieldGroup>
              {state.stages.map((stage) => (
                <StageOverrides key={stage.id} workspace={workspace} stage={stage} />
              ))}
            </FieldGroup>
          </FieldSet>
          <Separator />
          <AlertDialog onOpenChange={(open) => open || deleting.clear()}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <Trash2 /> Delete Workspace
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {workspace.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Its Ideas go too, and their running Sessions end. The folder on your Mac
                  is never touched.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <ErrorAlert error={deleting.error} />
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={deleting.busy}
                  onClick={async (event) => {
                    event.preventDefault();
                    if (await deleting.run(() => api.deleteWorkspace(workspace.id)))
                      navigate({ page: "home" });
                  }}
                >
                  Delete Workspace
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </AppSheetBody>
      </AppSheetContent>
    </Sheet>
  );
}

/** One Stage's overrides in this Workspace; a failed change says why under them. */
function StageOverrides({
  workspace,
  stage,
}: {
  workspace: Workspace;
  stage: AppState["stages"][number];
}) {
  const overriding = useAction();
  return (
    <Field>
      <FieldLabel>{stage.name}</FieldLabel>
      <LaunchOptionFields
        idPrefix={`override-${stage.id}`}
        inherited={stage.launch}
        value={workspace.overrides[stage.id] ?? {}}
        onChange={(next) =>
          void overriding.run(() => api.setOverrides(workspace.id, stage.id, next))
        }
      />
      <ErrorAlert error={overriding.error} />
    </Field>
  );
}

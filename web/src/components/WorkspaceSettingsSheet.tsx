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
import { type AppState, api, type Workspace } from "../api";
import { navigate } from "../route";
import { AppSheetBody, AppSheetContent } from "./AppSheet";
import { LaunchOptionFields } from "./LaunchOptionFields";

/** A Workspace's own settings: its name, its overrides of the Stages' Launch options, delete. */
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
                void api.renameWorkspace(workspace.id, name)
              }
            />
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
                <Field key={stage.id}>
                  <FieldLabel>{stage.name}</FieldLabel>
                  <LaunchOptionFields
                    idPrefix={`override-${stage.id}`}
                    inherited={stage.launch}
                    value={workspace.overrides[stage.id] ?? {}}
                    onChange={(next) =>
                      void api.setOverrides(workspace.id, stage.id, next)
                    }
                  />
                </Field>
              ))}
            </FieldGroup>
          </FieldSet>
          <Separator />
          <AlertDialog>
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
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    void api
                      .deleteWorkspace(workspace.id)
                      .then(() => navigate({ page: "home" }))
                  }
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </AppSheetBody>
      </AppSheetContent>
    </Sheet>
  );
}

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
import type { LaunchOption } from "../../../src/shared/launch-options.ts";
import { useAction } from "../action";
import { type AppState, api, type Workspace } from "../api";
import { navigate } from "../route";
import { AppSheetBody, AppSheetContent } from "./AppSheet";
import { Callout } from "./Callout";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { SkillsSetupRow } from "./SkillsSetup";

/**
 * A Workspace's own settings: its name, Skills setup while it isn't done, its overrides of the
 * Stages' Launch options, delete.
 * Each change that fails says why at its own field (tickets 170, 205).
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
            <Callout error={renaming.error}>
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
            </Callout>
          </Field>
          <SkillsSetupRow workspace={workspace} />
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
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <Callout error={deleting.error}>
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
                </Callout>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </AppSheetBody>
      </AppSheetContent>
    </Sheet>
  );
}

/** One Stage's overrides in this Workspace; a failed change says why at the option changed. */
function StageOverrides({
  workspace,
  stage,
}: {
  workspace: Workspace;
  stage: AppState["stages"][number];
}) {
  const overriding = useAction();
  const [changed, setChanged] = useState<LaunchOption>();
  return (
    <Field>
      <FieldLabel>{stage.name}</FieldLabel>
      <LaunchOptionFields
        idPrefix={`override-${stage.id}`}
        inherited={stage.launch}
        value={workspace.overrides[stage.id] ?? {}}
        onChange={(next, option) => {
          setChanged(option);
          void overriding.run(() => api.setOverrides(workspace.id, stage.id, next));
        }}
        failure={
          overriding.error && changed
            ? { option: changed, error: overriding.error }
            : undefined
        }
      />
    </Field>
  );
}

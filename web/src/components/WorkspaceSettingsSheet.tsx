import { Trash2 } from "lucide-react";
import { useState } from "react";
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
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import type { LaunchOption } from "../../../src/shared/launch-options.ts";
import { useAction } from "../action";
import { type AppState, api, type Workspace } from "../api";
import { homeInPlaceOf, useStepHere } from "../route";
import {
  AppSheet,
  AppSheetBody,
  AppSheetContent,
  AppSheetDescription,
  AppSheetHeader,
  AppSheetTitle,
} from "./AppSheet";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { SavedTextField } from "./SavedTextField";
import { SkillsSetupRow } from "./SkillsSetup";

/**
 * A Workspace's own settings: its name, how Skills setup stands, its overrides of the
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
  const deleting = useAction();
  // Delete's question is a step the phone's Back closes, onto these settings (ticket 435).
  const askingDelete = useStepHere("delete-workspace");

  return (
    <AppSheet open={open} onOpenChange={onOpenChange}>
      <AppSheetContent>
        <AppSheetHeader>
          <AppSheetTitle>Workspace settings</AppSheetTitle>
          <AppSheetDescription className="font-mono text-xs">
            {workspace.folder}
          </AppSheetDescription>
        </AppSheetHeader>
        <AppSheetBody>
          <SavedTextField
            id="workspace-rename"
            label="Name"
            required
            at={{ on: "workspace", id: workspace.id, field: "name" }}
            saved={workspace.name}
          />
          <SkillsSetupRow workspace={workspace} sessions={state.sessions} />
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
          <AlertDialog
            open={askingDelete.shown}
            onOpenChange={(open) => {
              if (open) return askingDelete.show();
              askingDelete.close();
              deleting.clear();
            }}
          >
            <AlertDialogTrigger asChild>
              <HostButton variant="outline" className="text-status-danger">
                <Trash2 /> Delete Workspace
              </HostButton>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{workspace.name}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  Its Ideas go too, and their running Sessions end. The folder on the Host
                  is never touched.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <Callout error={deleting.error}>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={deleting.busy}
                    onClick={async (event) => {
                      event.preventDefault();
                      if (await deleting.run(() => api.deleteWorkspace(workspace.id)))
                        homeInPlaceOf(`/w/${workspace.id}`);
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
    </AppSheet>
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
        savesToHost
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

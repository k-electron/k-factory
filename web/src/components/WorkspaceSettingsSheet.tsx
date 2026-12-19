import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import type { LaunchOption } from "../../../src/shared/launch-options.ts";
import { useAction } from "../action";
import { type AppState, api, type Stage, type Workspace } from "../api";
import { noteDeparture } from "../departure";
import { useGlide } from "../glide";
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
import { HostButton, HostDialogAction } from "./HostWait";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { SavedTextField } from "./SavedTextField";
import { SkillsSetupRow } from "./SkillsSetup";

/**
 * A Workspace's own settings, titled with its name (ticket 357): its name, how Skills setup
 * stands, the Stages whose Launch options it overrides, delete.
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
        {/* The header stands on a band, as every sheet's does (Storyboard 15, ticket 356). */}
        <AppSheetHeader className="bg-shade-band">
          <AppSheetTitle>{workspace.name}</AppSheetTitle>
          <AppSheetDescription>
            Workspace settings ·{" "}
            <span className="font-mono text-code">{workspace.folder}</span>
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
          <Overrides state={state} workspace={workspace} />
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
                  <HostDialogAction
                    variant="destructive"
                    busy={deleting.busy}
                    onClick={async (event) => {
                      event.preventDefault();
                      if (await deleting.run(() => api.deleteWorkspace(workspace.id))) {
                        // Home draws its card where it was, leaving (ticket 358).
                        noteDeparture(state, workspace.id);
                        homeInPlaceOf(`/w/${workspace.id}`);
                      }
                    }}
                  >
                    Delete Workspace
                  </HostDialogAction>
                </Callout>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </AppSheetBody>
      </AppSheetContent>
    </AppSheet>
  );
}

/**
 * The Stages this Workspace overrides, each a row with its three Selects, and `Override a Stage`,
 * a Combobox of the rest that adds the Stage's row in place, its Selects at the Pipeline's values
 * (Storyboard 15, step 2). A pick that acts (design language 2): the row overrides nothing until a
 * value is picked, so an untouched row lasts while the sheet is open. Picking the Pipeline's value
 * takes the Override off, and a row with none left fades out as the rows below glide.
 */
function Overrides({ state, workspace }: { state: AppState; workspace: Workspace }) {
  const [added, setAdded] = useState<readonly string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  useGlide(list);
  const overridden = (stage: Stage) =>
    Object.keys(workspace.overrides[stage.id] ?? {}).length > 0;
  const rows = state.stages.filter(
    (stage) => overridden(stage) || added.includes(stage.id),
  );
  const rest = state.stages.filter((stage) => !rows.includes(stage));
  return (
    <FieldSet>
      <FieldLegend>Launch options for this Workspace</FieldLegend>
      <FieldDescription>
        {rows.length === 0
          ? "Every Stage follows the Pipeline."
          : "These Stages start their Sessions differently here. Running Sessions keep the options they started with."}
      </FieldDescription>
      <div ref={list} className="grid gap-6">
        {rows.map((stage) => (
          <div key={stage.id} data-glide={`override-${stage.id}`}>
            <StageOverrides
              workspace={workspace}
              stage={stage}
              onCleared={() => setAdded((ids) => ids.filter((id) => id !== stage.id))}
            />
          </div>
        ))}
        {rest.length > 0 ? (
          <div data-glide="override-a-stage">
            <OverrideAStage
              stages={rest}
              onPick={(stage) => setAdded((ids) => [...ids, stage.id])}
            />
          </div>
        ) : null}
      </div>
    </FieldSet>
  );
}

/**
 * Override a Stage: a Combobox of the Stages with no row (design language 2.3, a set past about
 * ten), each with the Pipeline's values on its quiet line. Its trigger is an outline Button naming
 * the verb, since picking acts. Opened by a finger, its filter takes no focus (Base UI's own), so
 * a phone's keyboard stays down until the Owner taps it.
 */
function OverrideAStage({
  stages,
  onPick,
}: {
  stages: readonly Stage[];
  onPick: (stage: Stage) => void;
}) {
  return (
    <Combobox<Stage>
      items={stages}
      value={null}
      itemToStringLabel={(stage) => stage.name}
      onValueChange={(stage) => stage && onPick(stage)}
    >
      {/* An action that opens a list, so a Button in place of the Select-like trigger. */}
      <ComboboxPrimitive.Trigger
        aria-label="Override a Stage"
        render={<HostButton variant="outline" className="w-full pointer-coarse:h-11" />}
      >
        <Plus /> Override a Stage
      </ComboboxPrimitive.Trigger>
      <ComboboxContent>
        <ComboboxInput placeholder="Filter Stages" aria-label="Filter Stages" />
        <ComboboxEmpty>No Stage matches.</ComboboxEmpty>
        <ComboboxList>
          {(stage: Stage) => (
            <ComboboxItem key={stage.id} value={stage}>
              <span className="grid gap-0.5">
                {stage.name}
                <span className="text-muted-foreground text-xs">
                  Follows {stage.launch.model} · {stage.launch.effort} ·{" "}
                  {stage.launch.advisor}
                </span>
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** One Stage's Overrides in this Workspace; a failed change says why at the option changed. */
function StageOverrides({
  workspace,
  stage,
  onCleared,
}: {
  workspace: Workspace;
  stage: Stage;
  /** Its last Override was taken off. */
  onCleared: () => void;
}) {
  const overriding = useAction();
  const [changed, setChanged] = useState<LaunchOption>();
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label" className="mb-0">
        {stage.name}
      </FieldLegend>
      <LaunchOptionFields
        savesToHost
        idPrefix={`override-${stage.id}`}
        inherited={stage.launch}
        value={workspace.overrides[stage.id] ?? {}}
        onChange={(next, option) => {
          setChanged(option);
          if (Object.keys(next).length === 0) onCleared();
          void overriding.run(() => api.setOverrides(workspace.id, stage.id, next));
        }}
        failure={
          overriding.error && changed
            ? { option: changed, error: overriding.error }
            : undefined
        }
      />
    </FieldSet>
  );
}

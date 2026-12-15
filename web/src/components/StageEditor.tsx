import { Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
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
  ComboboxValue,
} from "@/components/ui/combobox";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import type { LaunchOption, LaunchOptions } from "../../../src/shared/launch-options.ts";
import type { SessionPolicy } from "../../../src/shared/pipeline.ts";
import { type FailingControl, useAction, useFailureAt } from "../action";
import { api, type Stage } from "../api";
import { useGlide } from "../glide";
import { movedTo, type Place, placesFor } from "../order";
import { useStepHere } from "../route";
import {
  AppSheet,
  AppSheetBody,
  AppSheetContent,
  AppSheetDescription,
  AppSheetHeader,
  AppSheetTitle,
} from "./AppSheet";
import { Callout } from "./Callout";
import { HostButton, HostComboboxTrigger, HostDialogAction } from "./HostWait";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { RoutesField } from "./RoutesField";
import { SavedTextField } from "./SavedTextField";
import { SessionPolicyField } from "./SessionPolicyField";

/**
 * One Stage's editor, a sheet over Settings' list (ticket 181): its Prompt first, the edit the
 * Owner comes for (ticket 360), then Session policy, Return Prompt, Launch options and Routes,
 * and at the foot, under "This Stage", its Name, its place in the Pipeline and Remove.
 * Every edit saves on its own, text when the field is left and choices as they change, and a
 * failure says why at the field and keeps what was typed (design language 3.5). Sessions
 * already running keep what they started with; only Sessions opened afterwards see a change.
 * While the Host can't be reached every save waits for it (ticket 215): the choices, moves and
 * Remove are off, and text left meanwhile is held and saved once the Host is back.
 */
export function StageEditor({
  stage,
  stages,
  open,
  onClose,
}: {
  /** The Stage shown; while closing, the one that was open, so the sheet leaves whole. */
  stage: Stage | undefined;
  stages: Stage[];
  open: boolean;
  onClose: () => void;
}) {
  return (
    <AppSheet open={open} onOpenChange={(next) => next || onClose()}>
      {/* Focus goes to the sheet, not its Prompt, so a phone's keyboard stays down until
          the Owner taps a field: most visits only read or pick. */}
      <AppSheetContent focusSheet>
        {stage ? (
          // Keyed, so another Stage's editor starts with none of this one's typing.
          <StageEditorBody
            key={stage.id}
            stage={stage}
            stages={stages}
            onRemoved={onClose}
          />
        ) : null}
      </AppSheetContent>
    </AppSheet>
  );
}

function StageEditorBody({
  stage,
  stages,
  onRemoved,
}: {
  stage: Stage;
  stages: Stage[];
  onRemoved: () => void;
}) {
  // Each control's failure shows at that control (ticket 205).
  const saves = useFailureAt();
  const index = stages.findIndex((s) => s.id === stage.id);
  const save = (change: Parameters<typeof api.updateStage>[1]) =>
    api.updateStage(stage.id, change);
  const [policy, setPolicy] = useChosen(stage.policy);
  const [launch, setLaunch] = useChosen(stage.launch);
  const [launchChanged, setLaunchChanged] = useState<LaunchOption>();
  const policyAt = saves.at("policy");
  const launchAt = saves.at("launch");
  const fields = useRef<HTMLDivElement>(null);
  useGlide(fields);

  return (
    <>
      {/* The header stands on a band, as every sheet's does (Storyboard 16, ticket 356). */}
      <AppSheetHeader className="bg-shade-band">
        <AppSheetTitle className="tracking-title">{stage.name}</AppSheetTitle>
        <AppSheetDescription>
          {index >= 0 ? `Stage ${index + 1} of ${stages.length}` : "Removed"}
        </AppSheetDescription>
      </AppSheetHeader>
      <AppSheetBody>
        {/* Each field is marked, so a field that comes or goes, a Route among them, fades while
            those below glide to their new places (ticket 192, design language 1.6 rule 4). */}
        <div ref={fields}>
          <FieldGroup data-glide="stage-fields">
            <div data-glide="stage-field:prompt">
              <SavedTextField
                id={`stage-prompt-${stage.id}`}
                label="Prompt"
                kind="code"
                at={{ on: "stage", id: stage.id, field: "prompt" }}
                saved={stage.prompt}
              >
                It can use {"{{title}}"}, {"{{notes}}"} and {"{{issue}}"} from the Idea.
              </SavedTextField>
            </div>
            <div data-glide="stage-field:policy">
              <Callout error={policyAt.error}>
                <div>
                  <SessionPolicyField
                    savesToHost
                    value={policy}
                    onChange={(next: SessionPolicy) =>
                      setPolicy(next, policyAt, save({ policy: next }))
                    }
                    lines={{
                      fresh: "Starts a new Claude conversation.",
                      continue:
                        "Carries on the Idea's last conversation, for Stages that build on it.",
                    }}
                  />
                </div>
              </Callout>
            </div>
            {/* Only a Continue Stage can be returned to in the same conversation (issue 101). */}
            {policy === "continue" && (
              <div data-glide="stage-field:return-prompt">
                <SavedTextField
                  id={`stage-return-prompt-${stage.id}`}
                  label="Return Prompt"
                  kind="code"
                  at={{ on: "stage", id: stage.id, field: "returnPrompt" }}
                  saved={stage.returnPrompt}
                >
                  Typed instead of the Prompt when an Idea comes back here in the same
                  conversation. Leave it empty to type the Prompt again.
                </SavedTextField>
              </div>
            )}
            <div data-glide="stage-field:launch">
              <LaunchOptionFields
                savesToHost
                idPrefix={`stage-${stage.id}`}
                value={launch}
                onChange={(next: LaunchOptions, changed) => {
                  setLaunchChanged(changed);
                  setLaunch(next, launchAt, save({ launch: next }));
                }}
                failure={
                  launchAt.error && launchChanged
                    ? { option: launchChanged, error: launchAt.error }
                    : undefined
                }
              />
            </div>
            <div data-glide="stage-field:routes-line">
              <FieldSeparator />
            </div>
            <div data-glide="stage-field:routes">
              <RoutesField stage={stage} stages={stages} saves={saves} />
            </div>
            <div data-glide="stage-field:this-stage-line">
              <FieldSeparator />
            </div>
            {/* What is rarely changed comes last, apart (ticket 360): the Name is already the
                sheet's title, and the Place and Remove Stage act on the Stage as a whole. */}
            <FieldSet data-glide="stage-field:this-stage">
              <FieldLegend>This Stage</FieldLegend>
              <FieldGroup>
                <SavedTextField
                  id={`stage-name-${stage.id}`}
                  label="Name"
                  at={{ on: "stage", id: stage.id, field: "name" }}
                  saved={stage.name}
                />
                <StagePlace stages={stages} index={index} saves={saves} />
                <RemoveStage stage={stage} onRemoved={onRemoved} />
              </FieldGroup>
            </FieldSet>
          </FieldGroup>
        </div>
      </AppSheetBody>
    </>
  );
}

/**
 * A choice shown as soon as it is made, while it saves (principle 21): it follows the saved
 * value as that changes, and goes back to it if the save fails.
 */
function useChosen<T>(saved: T) {
  const [chosen, setChosen] = useState(saved);
  const savedKey = JSON.stringify(saved);
  // biome-ignore lint/correctness/useExhaustiveDependencies: savedKey stands for saved
  useEffect(() => setChosen(saved), [savedKey]);
  /** Shows `next` at once while `control` runs its save, `work`. */
  const choose = (next: T, control: FailingControl, work: Promise<unknown>) => {
    setChosen(next);
    control.attempt(
      work.catch((caught: unknown) => {
        setChosen(saved);
        throw caught;
      }),
    );
  };
  return [chosen, choose] as const;
}

/**
 * Where the Stage sits in the Pipeline, and the pick that puts it elsewhere in one choice (ticket
 * 264): a Combobox of every place, named by the Stage it would follow, since the Stages pass
 * about ten (design language 2.3). Picking a place is the move, with no Button beside it, and a
 * failed move says why at the Combobox and shows the place it kept.
 */
function StagePlace({
  stages,
  index,
  saves,
}: {
  stages: Stage[];
  index: number;
  saves: ReturnType<typeof useFailureAt>;
}) {
  const id = useId();
  const placing = saves.at("place");
  const places = placesFor(
    stages.map((s) => s.name),
    index,
  );
  const [picked, pick] = useChosen<Place | null>(places[index] ?? null);
  const order = stages.map((s) => s.id);
  return (
    <Field>
      <FieldLabel htmlFor={id}>Place in the Pipeline</FieldLabel>
      <Combobox<Place>
        items={places}
        value={picked}
        onValueChange={(place) => {
          const next = place && movedTo(order, index, place.index);
          if (place && next) pick(place, placing, api.reorderStages(next));
        }}
        itemToStringLabel={(place) =>
          [place.label, place.after].filter(Boolean).join(" ")
        }
        isItemEqualToValue={(item, value) => item.index === value.index}
        disabled={index < 0 || placing.busy}
      >
        <Callout error={placing.error}>
          <HostComboboxTrigger id={id} className="w-full">
            <ComboboxValue>{(place: Place | null) => place?.label ?? ""}</ComboboxValue>
          </HostComboboxTrigger>
        </Callout>
        <ComboboxContent aria-label="Places in the Pipeline">
          <ComboboxInput placeholder="Filter" aria-label="Filter" />
          <ComboboxEmpty>No place matches</ComboboxEmpty>
          <ComboboxList>
            {(place: Place) => (
              <ComboboxItem
                key={place.index}
                value={place}
                className="py-2 pointer-coarse:min-h-11"
              >
                {place.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  );
}

/**
 * Remove, after asking, since a removed Stage can't come back (design language 3.4). The dialog
 * stays open until the request lands, and says why there if it fails.
 */
function RemoveStage({ stage, onRemoved }: { stage: Stage; onRemoved: () => void }) {
  const removing = useAction();
  // The question is a step the phone's Back closes, onto the Stage's editor (ticket 435).
  const asking = useStepHere("remove-stage");
  return (
    <AlertDialog
      open={asking.shown}
      onOpenChange={(open) => {
        if (open) return asking.show();
        asking.close();
        removing.clear();
      }}
    >
      <AlertDialogTrigger asChild>
        <HostButton
          variant="outline"
          className="w-fit text-status-danger pointer-coarse:h-11"
        >
          <Trash2 /> Remove Stage
        </HostButton>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove “{stage.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Its Prompt, Launch options and every Workspace's Overrides for it go. Ideas
            that passed through it keep it in their History. A Stage that holds Ideas
            can't be removed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <Callout error={removing.error}>
            <HostDialogAction
              variant="destructive"
              busy={removing.busy}
              onClick={async (event) => {
                event.preventDefault();
                if (await removing.run(() => api.deleteStage(stage.id)))
                  asking.leave(onRemoved);
              }}
            >
              Remove Stage
            </HostDialogAction>
          </Callout>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

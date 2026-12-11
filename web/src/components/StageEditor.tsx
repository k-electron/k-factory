import { Trash2 } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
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
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { LaunchOption, LaunchOptions } from "../../../src/shared/launch-options.ts";
import type { SessionPolicy } from "../../../src/shared/pipeline.ts";
import { type FailingControl, useAction, useFailureAt } from "../action";
import { api, type Stage } from "../api";
import { swapped } from "../order";
import { AppSheetBody, AppSheetContent } from "./AppSheet";
import { Callout } from "./Callout";
import { HostButton, HostDialogAction, useHostWait, WaitingAtLabel } from "./HostWait";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { RoutesField } from "./RoutesField";
import { SessionPolicyField } from "./SessionPolicyField";

/**
 * One Stage's editor, a sheet over Settings' list (ticket 181): its name, Prompt, Session
 * policy, Return Prompt, Launch options and Routes, then its place in the Pipeline and Remove.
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
    <Sheet open={open} onOpenChange={(next) => next || onClose()}>
      {/* Focus goes to the sheet, not its Name field, so a phone's keyboard stays down until
          the Owner taps a field: most visits only read or pick. */}
      <AppSheetContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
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
    </Sheet>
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

  return (
    <>
      <SheetHeader>
        <SheetTitle>{stage.name}</SheetTitle>
        <SheetDescription>
          {index >= 0 ? `Stage ${index + 1} of ${stages.length}` : "Removed"}
        </SheetDescription>
      </SheetHeader>
      <AppSheetBody>
        <FieldGroup>
          <SavedTextField
            id={`stage-name-${stage.id}`}
            label="Name"
            saved={stage.name}
            save={(name) => save({ name })}
          />
          <SavedTextField
            id={`stage-prompt-${stage.id}`}
            label="Prompt"
            multiline
            saved={stage.prompt}
            save={(prompt) => save({ prompt })}
          >
            It can use {"{{title}}"}, {"{{notes}}"} and {"{{issue}}"} from the Idea.
          </SavedTextField>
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
          {/* Only a Continue Stage can be returned to in the same conversation (issue 101). */}
          {policy === "continue" && (
            <SavedTextField
              id={`stage-return-prompt-${stage.id}`}
              label="Return Prompt"
              multiline
              saved={stage.returnPrompt}
              save={(returnPrompt) => save({ returnPrompt })}
            >
              Typed instead of the Prompt when an Idea comes back here in the same
              conversation. Leave it empty to type the Prompt again.
            </SavedTextField>
          )}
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
          <FieldSeparator />
          <RoutesField stage={stage} stages={stages} saves={saves} />
          <FieldSeparator />
          <StagePlace stages={stages} index={index} saves={saves} />
          <RemoveStage stage={stage} onRemoved={onRemoved} />
        </FieldGroup>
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
 * A text field that saves on its own when it is left, and a one-line one on Enter too (design
 * language 3.5). While it has focus it keeps what is being typed; otherwise it follows the saved
 * value. A failed save keeps the text and says why at the field. While the Host can't be
 * reached it stays live for typing, but leaving it holds the text rather than sending it, says
 * so at the end of its label's row, and saves it once the Host is back (ticket 215); until then
 * it keeps the held text over a newer saved value, as it does while being typed in.
 */
/**
 * A text field that saves on its own when it is left, waits for the Host to save, and says why
 * a save failed at the field, keeping what was typed (design language 3.5, ticket 215).
 */
export function SavedTextField({
  id,
  label,
  saved,
  save,
  multiline = false,
  children,
}: {
  id: string;
  label: ReactNode;
  saved: string;
  save: (text: string) => Promise<unknown>;
  multiline?: boolean;
  /** What the field is for, when its label doesn't say. */
  children?: ReactNode;
}) {
  const [text, setText] = useState(saved);
  const typing = useRef(false);
  // Text left while the Host was lost, to save once it is back.
  const held = useRef(false);
  const saving = useAction();
  const host = useHostWait();
  // A new saved value shows, unless the Owner is typing or text is held; leaving the field
  // never undoes it.
  useEffect(() => {
    if (!typing.current && !held.current) setText(saved);
  }, [saved]);
  const send = () => {
    held.current = false;
    const next = multiline ? text : text.trim();
    if (next !== saved) void saving.run(() => save(next));
  };
  const leave = () => {
    typing.current = false;
    if (host.waits) held.current = true;
    else send();
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: it acts as the Host comes back
  useEffect(() => {
    if (!host.waits && held.current && !typing.current) send();
  }, [host.waits]);
  const common = {
    id,
    value: text,
    "aria-describedby": host.describedBy,
    onFocus: () => {
      typing.current = true;
    },
    onBlur: leave,
  };
  return (
    <Field className="relative">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <WaitingAtLabel waits={host.waits} lineId={host.lineId} />
      <Callout error={saving.error}>
        {multiline ? (
          <Textarea
            {...common}
            rows={4}
            className="font-mono text-xs"
            onChange={(event) => setText(event.target.value)}
          />
        ) : (
          <Input
            {...common}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        )}
      </Callout>
      {children && <FieldDescription>{children}</FieldDescription>}
    </Field>
  );
}

/** Where the Stage sits in the Pipeline, and the moves one place up or down. */
function StagePlace({
  stages,
  index,
  saves,
}: {
  stages: Stage[];
  index: number;
  saves: ReturnType<typeof useFailureAt>;
}) {
  const order = stages.map((s) => s.id);
  const up = saves.at("up");
  const down = saves.at("down");
  const upOrder = index >= 0 ? swapped(order, index, -1) : undefined;
  const downOrder = index >= 0 ? swapped(order, index, 1) : undefined;
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label" className="mb-0">
        Place in the Pipeline
      </FieldLegend>
      <div className="flex gap-2">
        <Callout error={up.error}>
          <HostButton
            variant="outline"
            className="pointer-coarse:h-11"
            disabled={!upOrder}
            onClick={() => upOrder && up.attempt(api.reorderStages(upOrder))}
          >
            Move up
          </HostButton>
        </Callout>
        <Callout error={down.error}>
          <HostButton
            variant="outline"
            className="pointer-coarse:h-11"
            disabled={!downOrder}
            onClick={() => downOrder && down.attempt(api.reorderStages(downOrder))}
          >
            Move down
          </HostButton>
        </Callout>
      </div>
    </FieldSet>
  );
}

/**
 * Remove, after asking, since a removed Stage can't come back (design language 3.4). The dialog
 * stays open until the request lands, and says why there if it fails.
 */
function RemoveStage({ stage, onRemoved }: { stage: Stage; onRemoved: () => void }) {
  const removing = useAction();
  const [asking, setAsking] = useState(false);
  return (
    <AlertDialog
      open={asking}
      onOpenChange={(open) => {
        setAsking(open);
        if (!open) removing.clear();
      }}
    >
      <AlertDialogTrigger asChild>
        <HostButton
          variant="outline"
          className="w-fit text-destructive pointer-coarse:h-11"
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
              disabled={removing.busy}
              onClick={async (event) => {
                event.preventDefault();
                if (!(await removing.run(() => api.deleteStage(stage.id)))) return;
                setAsking(false);
                onRemoved();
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

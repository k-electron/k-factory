import { Plus } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import type { Idea, Workspace } from "../api";
import { carryDraft } from "../capture";
import { useGlide } from "../glide";
import { useSpinnerDue } from "../hooks";
import { replaceRoute, useStepHere } from "../route";
import { useAddIdea } from "./AddIdeaForm";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";
import { AddedChip } from "./IdeaChip";

/**
 * The capture is a step over the page it opens on, with no address of its own (Storyboard 20,
 * step 2): `show` opens it so the phone's Back closes it, as the New Workspace Dialog does.
 */
export const useCaptureStep = () => useStepHere("capture");

/** The address that opens the capture over Home, for a bookmark or a home-screen shortcut. */
export const CAPTURE_ADDRESS = "/capture";

/**
 * Opens the capture where the app was opened at `/capture` (ticket 433, Storyboard 20, Outside
 * k-factory): Home takes the address's place, so it reads `/`, and the capture is a step over it,
 * so Done, Close or Back leaves Home with nothing behind. With nowhere to add (no Workspace),
 * Home alone. The address already reads as Home (`parseRoute`), so no place is added.
 */
export function useCaptureAddress(canCapture: boolean): void {
  const step = useCaptureStep();
  // Once, as Home first draws with the state loaded.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on landing
  useEffect(() => {
    if (window.location.pathname !== CAPTURE_ADDRESS) return;
    replaceRoute({ page: "home" });
    if (canCapture) step.show();
  }, []);
}

/** The most Ideas the capture lists as added, newest first (Storyboard 20, step 3). */
const ADDED_SHOWN = 5;

/**
 * Captures an Idea from wherever the Owner is (ticket 432, Storyboard 20): the New Idea field,
 * focused as it opens so the keyboard is up; the Workspace it goes to, picked on `workspaceId`,
 * the likely one; Add Idea, or Enter. Each add clears the field, keeps its focus and lists the
 * Idea's chip under it, which opens its sheet in the Dialog's place. Picking a Workspace stays on
 * this Device and is live while the Host can't be reached; the add waits for it (design language
 * 3.3), and a failed add says why at the field (3.10). On a phone it sits at the top, so it grows
 * only downwards and stays above the keyboard; on a wide screen it is centred at a phone's width.
 */
export function CaptureDialog({
  workspaces,
  workspaceId,
}: {
  workspaces: readonly Workspace[];
  /** The Workspace it opens on. */
  workspaceId: string;
}) {
  const step = useCaptureStep();
  // An added Idea's sheet takes the Dialog's place in history, so Back from it goes where the
  // Owner came from (Storyboard 20, step 3).
  const openIdea = (idea: Idea) =>
    replaceRoute({ page: "workspace", workspaceId: idea.workspaceId, ideaId: idea.id });
  return (
    <Dialog
      open={step.shown}
      onOpenChange={(open) => (open ? step.show() : step.close())}
    >
      <DialogContent className="max-md:top-[max(--spacing(4),env(safe-area-inset-top))] max-md:translate-y-0 md:max-w-sm">
        {/* Made afresh each time it opens, so it opens on the likely Workspace with no adds. */}
        {step.shown ? (
          <Capture
            workspaces={workspaces}
            openOn={workspaceId}
            onDone={step.close}
            onOpenIdea={openIdea}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Capture({
  workspaces,
  openOn,
  onDone,
  onOpenIdea,
}: {
  workspaces: readonly Workspace[];
  openOn: string;
  onDone: () => void;
  onOpenIdea: (idea: Idea) => void;
}) {
  const pickerId = useId();
  const [workspaceId, setWorkspaceId] = useState(openOn);
  const { title, setTitle, add, adding, ready } = useAddIdea(workspaceId);
  const [added, setAdded] = useState<{ idea: Idea; workspace: string }[]>([]);
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useGlide(list);
  const slow = useSpinnerDue(adding.busy);
  const nameOf = (id: string) => workspaces.find((each) => each.id === id)?.name ?? "";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const idea = await add();
    // The field keeps the focus for the next thought, Add Idea pressed or Enter (step 3).
    field.current?.focus();
    if (idea)
      setAdded((was) =>
        [{ idea, workspace: nameOf(idea.workspaceId) }, ...was].slice(0, ADDED_SHOWN),
      );
  };
  const pick = (next: string) => {
    carryDraft(workspaceId, next);
    setWorkspaceId(next);
  };
  const latest = added[0];

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Add an Idea</DialogTitle>
        <DialogDescription className="sr-only">
          It goes to the foot of the picked Workspace's Idea queue.
        </DialogDescription>
      </DialogHeader>
      <Callout error={adding.error}>
        <Input
          ref={field}
          aria-label="New Idea"
          placeholder="Drop an Idea…"
          className="pointer-coarse:h-11"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Callout>
      <Field>
        <FieldLabel htmlFor={pickerId}>Workspace</FieldLabel>
        <Select value={workspaceId} onValueChange={pick}>
          <SelectTrigger
            id={pickerId}
            // Above the trigger's own default height, so it is a thumb's target (1.4).
            className="w-full pointer-coarse:data-[size=default]:h-11"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {workspaces.map((each) => (
              <SelectItem key={each.id} value={each.id}>
                {each.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          onClick={onDone}
        >
          Done
        </Button>
        <HostButton
          type="submit"
          disabled={!ready}
          aria-busy={adding.busy || undefined}
          className="pointer-coarse:h-11"
        >
          {/* The button keeps its name while it spins; aria-busy says it is on its way. */}
          {slow ? (
            <Spinner role="presentation" aria-label={undefined} aria-hidden />
          ) : (
            <Plus />
          )}{" "}
          Add Idea
        </HostButton>
      </div>
      {/* Read out as each add lands; it stays put, so the chips under it carry the change. */}
      <p role="status" className="text-muted-foreground text-sm">
        {latest ? `Added to ${latest.workspace}'s Idea queue` : ""}
      </p>
      {added.length > 0 ? (
        <ul ref={list} aria-label="Added" className="grid gap-2">
          {added.map(({ idea, workspace }) => (
            <li
              key={idea.id}
              data-glide={`added:${idea.id}`}
              className="flex min-w-0 items-center gap-2 decor-appear"
            >
              <AddedChip idea={idea} onOpen={() => onOpenIdea(idea)} />
              <span className="shrink-0 text-muted-foreground text-xs">{workspace}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}

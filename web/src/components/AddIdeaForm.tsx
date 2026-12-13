import { Plus } from "lucide-react";
import type { FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { useAction } from "../action";
import { api, type Idea } from "../api";
import { rememberAdded } from "../capture";
import { setIdeaDraft, useIdeaDraft } from "../ideaDraft";
import { Callout } from "./Callout";
import { HostButton, useHostWait, WaitingBeside } from "./HostWait";

/**
 * One way to add an Idea to a Workspace's Idea queue, for the board's field and the capture
 * Dialog alike (ticket 432). The title is the Workspace's draft on this Device until the Idea is
 * saved (ticket 185), so a failed add keeps what the Owner typed (ticket 170); while the Host
 * can't be reached the add waits for it (ticket 215); and an add is remembered as this Device's
 * last, which the capture opens on (Storyboard 20).
 */
export function useAddIdea(workspaceId: string) {
  const title = useIdeaDraft(workspaceId);
  const adding = useAction();
  const host = useHostWait();
  const add = async (): Promise<Idea | undefined> => {
    const text = title.trim();
    if (text === "" || host.waits) return undefined;
    let added: Idea | undefined;
    const worked = await adding.run(async () => {
      added = await api.createIdea(workspaceId, text);
    });
    if (!worked) return undefined;
    setIdeaDraft(workspaceId, "");
    rememberAdded(workspaceId);
    return added;
  };
  return {
    title,
    setTitle: (text: string) => setIdeaDraft(workspaceId, text),
    add,
    adding,
    host,
    /** Whether Add can be pressed: something typed, and no add already on its way. */
    ready: title.trim() !== "" && !adding.busy,
  };
}

/**
 * Drops an Idea into the board's Idea queue with one line. Notes can come later. `quiet` draws
 * Add as an outline Button, where another action is the view's one default (ticket 355).
 */
export function AddIdeaForm({
  workspaceId,
  quiet = false,
}: {
  workspaceId: string;
  quiet?: boolean;
}) {
  const { title, setTitle, add, adding, host, ready } = useAddIdea(workspaceId);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void add();
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <WaitingBeside waits={host.waits} lineId={host.lineId}>
        <Callout error={adding.error}>
          <Input
            aria-label="New Idea"
            placeholder="Drop an Idea…"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Callout>
      </WaitingBeside>
      <HostButton
        lineBeside={host.lineId}
        type="submit"
        size="icon"
        variant={quiet ? "outline" : "default"}
        aria-label="Add Idea"
        busy={adding.busy}
        disabled={!ready}
      >
        <Plus />
      </HostButton>
    </form>
  );
}

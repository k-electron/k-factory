import { Plus } from "lucide-react";
import type { FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { useAction } from "../action";
import { api } from "../api";
import { setIdeaDraft, useIdeaDraft } from "../ideaDraft";
import { Callout } from "./Callout";
import { HostButton, useHostWait, WaitingBeside } from "./HostWait";

/**
 * Drops an Idea into the Idea queue with one line. Notes can come later. The line clears only
 * once the Idea is saved, so a failed add keeps what the Owner typed (ticket 170). Until then
 * this Device keeps it as the Workspace's draft, so a reload doesn't lose it (ticket 185). While
 * the Host can't be reached the Add waits for it, and the field says so (ticket 215).
 */
export function AddIdeaForm({ workspaceId }: { workspaceId: string }) {
  const title = useIdeaDraft(workspaceId);
  const setTitle = (text: string) => setIdeaDraft(workspaceId, text);
  const adding = useAction();
  const host = useHostWait();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = title.trim();
    if (text === "" || host.waits) return;
    if (await adding.run(() => api.createIdea(workspaceId, text))) setTitle("");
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
        aria-label="Add Idea"
        disabled={title.trim() === "" || adding.busy}
      >
        <Plus />
      </HostButton>
    </form>
  );
}

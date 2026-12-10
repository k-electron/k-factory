import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "../action";
import { api } from "../api";
import { Callout } from "./Callout";

/**
 * Drops an Idea into the Idea queue with one line. Notes can come later. The line clears only
 * once the Idea is saved, so a failed add keeps what the Owner typed (ticket 170).
 */
export function AddIdeaForm({ workspaceId }: { workspaceId: string }) {
  const [title, setTitle] = useState("");
  const adding = useAction();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = title.trim();
    if (text === "") return;
    if (await adding.run(() => api.createIdea(workspaceId, text))) setTitle("");
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <Callout error={adding.error}>
        <Input
          aria-label="New Idea"
          placeholder="Drop an Idea…"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Callout>
      <Button
        type="submit"
        size="icon"
        aria-label="Add Idea"
        disabled={title.trim() === "" || adding.busy}
      >
        <Plus />
      </Button>
    </form>
  );
}

import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "../api";

/** Drops an Idea into the Idea queue with one line. Notes can come later. */
export function AddIdeaForm({ workspaceId }: { workspaceId: string }) {
  const [title, setTitle] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = title.trim();
    if (text === "") return;
    setTitle("");
    await api.createIdea(workspaceId, text);
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        aria-label="New Idea"
        placeholder="Drop an Idea…"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <Button
        type="submit"
        size="icon"
        aria-label="Add Idea"
        disabled={title.trim() === ""}
      >
        <Plus />
      </Button>
    </form>
  );
}

import { Trash2 } from "lucide-react";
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
import { useAction } from "../action";
import { api, type Idea } from "../api";
import { Callout } from "./Callout";
import { HostButton, useHostWait, WAITING_WORDS_ROOM, WaitingWords } from "./HostWait";

/**
 * Deletes an Idea from its sheet, once the Owner confirms: it can't be undone. The dialog stays
 * open until the delete lands, so a failure shows at its Delete (tickets 170, 205).
 */
export function DeleteIdea({ idea }: { idea: Idea }) {
  const deleting = useAction();
  const host = useHostWait();
  return (
    <AlertDialog onOpenChange={(open) => open || deleting.clear()}>
      {/* Deleting waits for the Host, so its confirmation can't open meanwhile (ticket 215). */}
      <AlertDialogTrigger asChild>
        <HostButton variant="outline" className="w-full text-destructive">
          <Trash2 /> Delete Idea
        </HostButton>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{idea.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            The Idea and its History go. This can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <Callout error={deleting.error}>
            <AlertDialogAction
              variant="destructive"
              className={WAITING_WORDS_ROOM}
              disabled={deleting.busy || host.waits}
              aria-describedby={host.describedBy}
              onClick={(event) => {
                event.preventDefault();
                void deleting.run(() => api.deleteIdea(idea.id));
              }}
            >
              <WaitingWords waits={host.waits} lineId={host.lineId}>
                Delete
              </WaitingWords>
            </AlertDialogAction>
          </Callout>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

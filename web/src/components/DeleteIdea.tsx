import { Trash2 } from "lucide-react";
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
import { useAction } from "../action";
import { api, type Idea } from "../api";
import { useStepHere } from "../route";
import { Callout } from "./Callout";
import { HostButton, HostDialogAction } from "./HostWait";

/**
 * Deletes an Idea from its sheet, once the Owner confirms: it can't be undone. The dialog stays
 * open until the delete lands, so a failure shows at its Delete (tickets 170, 205).
 */
export function DeleteIdea({ idea }: { idea: Idea }) {
  const deleting = useAction();
  // The question is a step the phone's Back closes, onto the Idea's sheet (ticket 435).
  const asking = useStepHere("delete-idea");
  return (
    <AlertDialog
      open={asking.shown}
      onOpenChange={(open) => {
        if (open) return asking.show();
        asking.close();
        deleting.clear();
      }}
    >
      {/* Deleting waits for the Host, so its confirmation can't open meanwhile (ticket 215). */}
      <AlertDialogTrigger asChild>
        <HostButton variant="outline" className="w-full text-status-danger">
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
            <HostDialogAction
              variant="destructive"
              disabled={deleting.busy}
              onClick={async (event) => {
                event.preventDefault();
                if (await deleting.run(() => api.deleteIdea(idea.id))) asking.leave();
              }}
            >
              Delete
            </HostDialogAction>
          </Callout>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

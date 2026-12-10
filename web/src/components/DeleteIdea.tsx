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
import { Button } from "@/components/ui/button";
import { useAction } from "../action";
import { api, type Idea } from "../api";
import { Callout } from "./Callout";

/**
 * Deletes an Idea from its sheet, once the Owner confirms: it can't be undone. The dialog stays
 * open until the delete lands, so a failure shows at its Delete (tickets 170, 205).
 */
export function DeleteIdea({ idea }: { idea: Idea }) {
  const deleting = useAction();
  return (
    <AlertDialog onOpenChange={(open) => open || deleting.clear()}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="w-full text-destructive">
          <Trash2 /> Delete Idea
        </Button>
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
              disabled={deleting.busy}
              onClick={(event) => {
                event.preventDefault();
                void deleting.run(() => api.deleteIdea(idea.id));
              }}
            >
              Delete
            </AlertDialogAction>
          </Callout>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

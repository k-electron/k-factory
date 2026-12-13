import { Ellipsis, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Workspace } from "../api";
import { pressHandlers } from "../decoration";
import { CaptureDialog, useCaptureStep } from "./CaptureDialog";

/**
 * The Session page's More (Storyboard 2's TopBar, Storyboard 20 from a Session page): the
 * Session's other actions, behind a ghost icon, since Send stays the page's one default. Its first
 * row, Add Idea…, opens the capture on the Session's own Workspace (ticket 434); ticket 263 adds
 * Recover…, a separator and Close Session under it. The menu floats at `shadow-floating`, on
 * `shade-raised` in dark, as every DropdownMenu does.
 */
/**
 * Keeps the click that ends a tap from landing on what lay under an open menu. A menu closes as
 * the finger goes down, which lets the page take pointers again before the click arrives, so on
 * a phone the tap that closed it would also press the TopBar's arrow or Send. The next press
 * forgets it, so a touch that scrolled rather than tapped swallows nothing later.
 */
function swallowNextClick() {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    forget();
  };
  const forget = () => {
    document.removeEventListener("click", swallow, true);
    document.removeEventListener("pointerdown", forget, true);
  };
  document.addEventListener("click", swallow, true);
  // After this press has been handled, so only the next one forgets.
  setTimeout(() => document.addEventListener("pointerdown", forget, true));
}

export function SessionMore({
  workspaces,
  workspaceId,
}: {
  workspaces: readonly Workspace[];
  workspaceId: string;
}) {
  const capturing = useCaptureStep();
  return (
    <>
      {/* A tap outside only closes it and presses nothing under it (Storyboard 11, step 2). */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="More"
            className="decor-press pointer-coarse:size-11"
            {...pressHandlers}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onPointerDownOutside={swallowNextClick}>
          <DropdownMenuItem className="pointer-coarse:min-h-11" onSelect={capturing.show}>
            <Plus />
            Add Idea…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CaptureDialog workspaces={workspaces} workspaceId={workspaceId} />
    </>
  );
}

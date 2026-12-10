import {
  ArrowRight,
  ArrowRightLeft,
  MoreVertical,
  TerminalSquare,
  Trash2,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api, type Idea, type Stage } from "../api";
import { moveIdeaTo, moveOffers, moveTargets } from "../move";
import { pickerValueOf } from "../place";
import { ButtonCard, ButtonCardTrigger } from "./ButtonCard";
import { useConfirmFinish } from "./FinishConfirmation";
import { RouteLabel } from "./RouteLabel";

/** One Idea in a column: tap to open it, or move it from its menu. */
export function IdeaCard({
  idea,
  stages,
  running,
  finished,
  current = false,
  onOpen,
}: {
  idea: Idea;
  stages: Stage[];
  running: boolean;
  /** Whether a Session of this Done Idea is still open (#84). */
  finished: boolean;
  /** Whether this is the Idea whose Session is open beside the Pipeline. */
  current?: boolean;
  onOpen: () => void;
}) {
  const confirmFinish = useConfirmFinish();
  const offers = moveOffers(idea, stages, confirmFinish);
  const element = useRef<HTMLDivElement>(null);
  // The current Idea is scrolled into sight, wherever it sits in the panel.
  useEffect(() => {
    if (current) element.current?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <ButtonCard
      className="gap-1 py-3 aria-[current=true]:ring-2 aria-[current=true]:ring-primary"
      aria-current={current || undefined}
      ref={element}
    >
      <CardHeader className="px-3">
        <CardTitle className="text-sm leading-snug wrap-anywhere">
          <ButtonCardTrigger onClick={onOpen}>{idea.title}</ButtonCardTrigger>
        </CardTitle>
        {idea.notes ? (
          <CardDescription className="line-clamp-2 text-xs">{idea.notes}</CardDescription>
        ) : null}
        <CardAction className="relative z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={`Actions for ${idea.title}`}
              >
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {offers.map((offer) => (
                <DropdownMenuItem key={offer.key} onSelect={() => void offer.take()}>
                  <ArrowRight /> <RouteLabel words={offer} />
                </DropdownMenuItem>
              ))}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <ArrowRightLeft /> Move to
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuLabel>Stage</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={pickerValueOf(idea)}
                    onValueChange={(value) => void moveIdeaTo(idea, value, confirmFinish)}
                  >
                    {moveTargets(idea, stages).map((target) => (
                      <DropdownMenuRadioItem key={target.value} value={target.value}>
                        {target.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => void api.deleteIdea(idea.id)}
              >
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
        {idea.issue || running || finished ? (
          <div className="flex flex-wrap gap-1 pt-1">
            {idea.issue ? <Badge variant="outline">{idea.issue}</Badge> : null}
            {running ? (
              <Badge variant="secondary">
                <TerminalSquare className="text-status-live" /> Running
              </Badge>
            ) : null}
            {finished ? <Badge variant="outline">Finished</Badge> : null}
          </div>
        ) : null}
      </CardHeader>
    </ButtonCard>
  );
}

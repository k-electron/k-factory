import {
  ArrowRight,
  ArrowRightLeft,
  MoreVertical,
  TerminalSquare,
  Trash2,
} from "lucide-react";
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

/** One Idea in a column: tap to open it, or move it from its menu. */
export function IdeaCard({
  idea,
  stages,
  running,
  onOpen,
}: {
  idea: Idea;
  stages: Stage[];
  running: boolean;
  onOpen: () => void;
}) {
  const offers = moveOffers(idea, stages);
  return (
    <ButtonCard className="gap-1 py-3">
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
                  <ArrowRight /> {offer.label}
                  {offer.target ? (
                    <span className="text-muted-foreground"> {offer.target}</span>
                  ) : null}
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
                    onValueChange={(value) => void moveIdeaTo(idea.id, value)}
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
        {idea.issue || running ? (
          <div className="flex flex-wrap gap-1 pt-1">
            {idea.issue ? <Badge variant="outline">{idea.issue}</Badge> : null}
            {running ? (
              <Badge variant="secondary">
                <TerminalSquare className="text-status-live" /> Running
              </Badge>
            ) : null}
          </div>
        ) : null}
      </CardHeader>
    </ButtonCard>
  );
}

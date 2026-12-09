import {
  ArrowRight,
  ArrowRightLeft,
  MoreVertical,
  TerminalSquare,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { moveIdeaTo, moveTargets, nextMove } from "../move";
import { pickerValueOf } from "../place";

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
  const next = nextMove(idea, stages);
  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={idea.title}
      className="cursor-pointer gap-1 py-3 transition-colors hover:bg-accent/40"
      onClick={onOpen}
      onKeyDown={(event) => event.key === "Enter" && onOpen()}
    >
      <CardHeader className="px-3">
        <CardTitle className="text-sm leading-snug wrap-anywhere">{idea.title}</CardTitle>
        {idea.notes ? (
          <CardDescription className="line-clamp-2 text-xs">{idea.notes}</CardDescription>
        ) : null}
        <CardAction>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={`Actions for ${idea.title}`}
                onClick={(event) => event.stopPropagation()}
              >
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
              {next ? (
                <DropdownMenuItem onSelect={() => void moveIdeaTo(idea.id, next.value)}>
                  <ArrowRight /> {next.label}
                </DropdownMenuItem>
              ) : null}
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
                    {moveTargets(idea, stages)
                      .filter((target) => target.value !== next?.value)
                      .map((target) => (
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
    </Card>
  );
}

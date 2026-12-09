import { ArrowRightLeft, MoreVertical, TerminalSquare, Trash2 } from "lucide-react";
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
import { IDEA_QUEUE } from "../ideaQueue";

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
        <CardTitle className="text-sm leading-snug">{idea.title}</CardTitle>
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
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <ArrowRightLeft /> Move to
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuLabel>Stage</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={idea.stageId ?? IDEA_QUEUE}
                    onValueChange={(value) =>
                      void api.updateIdea(idea.id, {
                        stageId: value === IDEA_QUEUE ? null : value,
                      })
                    }
                  >
                    <DropdownMenuRadioItem value={IDEA_QUEUE}>
                      Idea queue
                    </DropdownMenuRadioItem>
                    {stages.map((stage) => (
                      <DropdownMenuRadioItem key={stage.id} value={stage.id}>
                        {stage.name}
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

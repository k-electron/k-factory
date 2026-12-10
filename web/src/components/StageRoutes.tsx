import { CornerUpLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Stage } from "../api";
import { isBackRoute, routeWords } from "../place";
import { MoveOfferLabel } from "./MoveOfferLabel";

/**
 * A Stage's Routes on the board (#65), in order, so the Pipeline reads as a graph: a Route back
 * to an earlier Stage carries a back arrow and reads "Back:" to a screen reader.
 */
export function StageRoutes({ stage, stages }: { stage: Stage; stages: Stage[] }) {
  if (stage.routes.length === 0) return null;
  return (
    <ul aria-label={`${stage.name} Routes`} className="flex flex-wrap gap-1 px-1">
      {stage.routes.map((route) => {
        const back = isBackRoute(stages, stage.id, route);
        return (
          <li key={route.id}>
            <Badge
              variant="outline"
              data-back={back || undefined}
              className="max-w-full whitespace-normal text-left font-normal text-muted-foreground data-back:border-dashed"
            >
              {back ? (
                <>
                  <CornerUpLeft aria-hidden />
                  <span className="sr-only">Back: </span>
                </>
              ) : null}
              <span>
                <MoveOfferLabel offer={routeWords(stages, route)} />
              </span>
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}

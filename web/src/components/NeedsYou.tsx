import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { ATTENTION_ICONS, type NeedsYou, needsYouCounts } from "../attention";

/**
 * What needs the Owner somewhere, rolled up from its Sessions (ticket 452, principle 17): each
 * count with its icon and its words, "1 Waiting · 1 Bell", in the Attention colour, never the
 * colour or the number alone (design language 1.1, 3.2). Nothing when nothing needs the Owner.
 * A mark: it takes no motion (3.12, principle 18).
 */
export function NeedsYouWords({
  needs,
  className,
}: {
  needs: NeedsYou | undefined;
  className?: string;
}) {
  const counts = needs ? needsYouCounts(needs) : [];
  if (counts.length === 0) return null;
  return (
    <span
      data-slot="needs-you"
      className={cn(
        "inline-flex items-center gap-1.5 font-medium text-status-attention",
        className,
      )}
    >
      {counts.map(({ kind, words }, index) => {
        const Icon = ATTENTION_ICONS[kind];
        return (
          <Fragment key={kind}>
            {index > 0 ? <span aria-hidden>·</span> : null}
            <span className="inline-flex items-center gap-1">
              <Icon aria-hidden className="size-3.5 shrink-0" />
              <span>{words}</span>
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

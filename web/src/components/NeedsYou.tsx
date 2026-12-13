import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { ATTENTION_ICONS, type NeedsYou, needsYouWords } from "../attention";

/**
 * What needs the Owner somewhere, rolled up from its Sessions (ticket 452, principle 17): each
 * count with its icon and its words, "1 Waiting · 1 Bell", in the Attention colour, never the
 * colour or the number alone (design language 1.1, 3.2). Nothing when nothing needs the Owner;
 * it fades in as it comes.
 */
export function NeedsYouWords({
  needs,
  className,
}: {
  needs: NeedsYou | undefined;
  className?: string;
}) {
  if (!needs) return null;
  const words = needsYouWords(needs);
  if (words.length === 0) return null;
  const kinds = (["waiting", "bell"] as const).filter((kind) => needs[kind] > 0);
  return (
    <span
      data-slot="needs-you"
      className={cn(
        "decor-appear inline-flex items-center gap-1.5 font-medium text-status-attention",
        className,
      )}
    >
      {kinds.map((kind, index) => {
        const Icon = ATTENTION_ICONS[kind];
        return (
          <Fragment key={kind}>
            {index > 0 ? <span aria-hidden>·</span> : null}
            <span className="inline-flex items-center gap-1">
              <Icon aria-hidden className="size-3.5 shrink-0" />
              <span>{words[index]}</span>
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

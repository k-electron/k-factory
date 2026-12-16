import { Check, Copy } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** How long a Copy button says what happened. */
const SAID_MS = 1500;

/**
 * A ghost icon Button that puts `text` on the clipboard inside the tap, as WebKit requires
 * (ticket 681). For a moment its icon is a tick and the word Copied shows on its `side`, or
 * Couldn't copy if the clipboard refused; the word sits outside the flow, so nothing moves.
 */
export function CopyButton({
  text,
  label,
  side,
  className,
}: {
  text: string;
  /** Its name, such as "Copy reply". */
  label: string;
  /** Where the word shows: beside the Button's left or right edge. */
  side: "left" | "right";
  className?: string;
}) {
  const [said, setSaid] = React.useState<"copied" | "failed">();

  React.useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(undefined), SAID_MS);
    return () => clearTimeout(timer);
  }, [said]);

  return (
    <span className={cn("relative inline-flex", className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        className="text-muted-foreground pointer-coarse:size-11"
        onClick={() => {
          const written = navigator.clipboard?.writeText(text);
          if (!written) return setSaid("failed");
          written.then(
            () => setSaid("copied"),
            () => setSaid("failed"),
          );
        }}
      >
        {said === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
      <span
        aria-live="polite"
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-sm bg-background px-1 text-xs",
          side === "right" ? "left-full" : "right-full",
          said === "failed" ? "text-status-danger" : "text-muted-foreground",
          !said && "hidden",
        )}
      >
        {said === "copied" ? "Copied" : said === "failed" ? "Couldn't copy" : ""}
      </span>
    </span>
  );
}

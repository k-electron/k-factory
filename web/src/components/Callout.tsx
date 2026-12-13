import { CircleAlert, X } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { type ReactElement, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Something a Callout can point at without wrapping it, such as a chip found by its Idea. */
export interface Measurable {
  getBoundingClientRect(): DOMRect;
}

/**
 * Why one action the Owner just took failed, pinned to the control it is about (design language
 * §3.10, ticket 205). It floats over the page, so nothing moves; it never takes focus, so typing
 * goes on; and it stays until the action works, the control is edited, or the Owner presses ×
 * or Escape. A tap elsewhere leaves it. Give it the control as its child, or, where no single
 * control was used, the thing that moved as `at`.
 */
export function Callout({
  error,
  children,
  at,
  className,
}: {
  /** The server's words for the failure, or nothing while the action hasn't failed. */
  error: string | undefined;
  children?: ReactElement;
  at?: Measurable;
  /** Added to the Callout itself, which opens outside the page: the Design page's Light or Dark. */
  className?: string;
}) {
  const [dismissed, setDismissed] = useState(false);
  // A new failure, even with the same words, shows again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: error is the trigger, not a value read
  useEffect(() => setDismissed(false), [error]);
  const dismiss = () => setDismissed(true);
  return (
    <Popover
      open={error !== undefined && !dismissed}
      onOpenChange={(open) => open || dismiss()}
    >
      {children ? (
        // Radix's own Anchor, so the control keeps its data-slot and the styles that key on it.
        <PopoverPrimitive.Anchor asChild onInput={dismiss}>
          {children}
        </PopoverPrimitive.Anchor>
      ) : (
        at && <PopoverPrimitive.Anchor virtualRef={{ current: at }} />
      )}
      <PopoverContent
        data-callout=""
        side="bottom"
        align="start"
        collisionPadding={8}
        className={cn(
          "flex w-auto max-w-[min(20rem,calc(100vw-2rem))] items-start gap-2 border-status-danger/50 p-3 text-status-danger",
          className,
        )}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <p role="alert" className="min-w-0 flex-1 text-sm">
          {error}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Dismiss"
          className="-m-1.5 size-7 text-status-danger pointer-coarse:-m-3 pointer-coarse:size-11"
          onClick={dismiss}
        >
          <X />
        </Button>
        <PopoverPrimitive.Arrow className="fill-popover" width={12} height={6} />
      </PopoverContent>
    </Popover>
  );
}

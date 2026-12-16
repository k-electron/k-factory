import type { ReactNode } from "react";
import { CopyButton } from "./CopyButton";

/** A code block with its Copy under it, at its right (ticket 681). */
export function CodeBlock({ code, children }: { code: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-end">
      <div className="w-full">{children}</div>
      <CopyButton text={code} label="Copy code" />
    </div>
  );
}

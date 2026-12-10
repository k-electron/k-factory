import type { RouteWords } from "../place";

/** A Route's words, on the board or an Idea's offers: the label, then "→ Build" in a quieter tone when a named Route says where. */
export function RouteLabel({ words }: { words: RouteWords }) {
  return (
    <>
      {words.label}
      {words.targetLabel ? (
        <span className="opacity-70"> → {words.targetLabel}</span>
      ) : null}
    </>
  );
}

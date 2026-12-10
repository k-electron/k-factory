import type { RouteWords } from "../place";

/** A Route's words, on an offer or the board: the label, then "→ Build" in a quieter tone when a named Route says where. */
export function MoveOfferLabel({ offer }: { offer: RouteWords }) {
  return (
    <>
      {offer.label}
      {offer.targetLabel ? (
        <span className="opacity-70"> → {offer.targetLabel}</span>
      ) : null}
    </>
  );
}

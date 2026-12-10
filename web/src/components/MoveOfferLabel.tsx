import type { MoveOffer } from "../move";

/** A Move offer's words: the label, then "→ Build" in a quieter tone when a named Route says where. */
export function MoveOfferLabel({ offer }: { offer: MoveOffer }) {
  return (
    <>
      {offer.label}
      {offer.targetLabel ? (
        <span className="opacity-70"> → {offer.targetLabel}</span>
      ) : null}
    </>
  );
}

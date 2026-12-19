import { type RefObject, useId, useLayoutEffect, useRef, useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item } from "@/components/ui/item";
import { SPECIMEN_SECTIONS } from "../designLanguage";
import { useGlide } from "../glide";
import { type PartSections, sectionsByPart, sectionsMatching } from "../pageSections";
import { SectionLink } from "./DesignSpecimen";

/** The Sections index's own address, which the sticky bar's Sections link goes to. */
export const INDEX_ID = "sections";

/**
 * The Design page's Sections index (ticket 266): every section a row under its part, each a
 * link to its address, read from the page's own list. The Owner comes for one section, usually
 * by its number, so a filter above the rows narrows them by number or name (design language 2,
 * "Going into one of many things"; 3.11). The rows flow with the page, every one its full height,
 * since vertical scroll is the page's (2.4, issue 398): a filter shortens the index, and what was
 * below glides up from where it was, so nothing jumps (1.6, rules 3 and 4). `page` holds the
 * index and the parts below it. Nothing takes the focus by itself, so a phone's keyboard stays
 * down.
 */
export function DesignIndex({ page }: { page: RefObject<HTMLElement | null> }) {
  const [filter, setFilter] = useState("");
  // Only a new filter moves what is below. The page renders the index again for other reasons,
  // and in the same commit a part can grow as its values fill in: a glide then would slide the
  // parts below it, and a section the page goes to meanwhile would land short of where it stops.
  const glidedFor = useRef(filter);
  useGlide(page, { off: filter === glidedFor.current });
  useLayoutEffect(() => {
    glidedFor.current = filter;
  });
  const filterId = useId();
  const parts = sectionsByPart(sectionsMatching(SPECIMEN_SECTIONS, filter));
  return (
    <nav id={INDEX_ID} aria-label="Sections" className="flex flex-col gap-2">
      <p className="text-muted-foreground text-sm">
        The design language as k-factory draws it, from its own tokens and components.
        Each section has its number in docs/design-language.md, and its address here.
        Light and Dark change this page only.
      </p>
      <Field orientation="horizontal" className="gap-2">
        <FieldLabel htmlFor={filterId} className="flex-none">
          Filter
        </FieldLabel>
        <Input
          id={filterId}
          placeholder="Number or name"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </Field>
      {/* A flat card under the bar's band (Storyboard 18, tickets 356, 835 and 848). */}
      <div data-glide="index" className="rounded-xl border bg-card p-1">
        {parts.length === 0 ? (
          <p data-glide="index:none" className="p-3 text-muted-foreground text-sm">
            No sections match “{filter.trim()}”.
          </p>
        ) : (
          parts.map((part) => <Part key={part.number} part={part} />)
        )}
      </div>
    </nav>
  );
}

/** One part's sections, under its name. */
function Part({ part }: { part: PartSections }) {
  const id = useId();
  return (
    <div data-glide={`index:${part.number}`}>
      <p id={id} className="px-2 pt-2 pb-1 font-medium text-muted-foreground text-xs">
        {part.number}. {part.name}
      </p>
      <ul aria-labelledby={id} className="flex flex-col">
        {part.sections.map((section) => (
          <li key={section.number} data-glide={`index:${section.number}`}>
            <Item
              asChild
              size="sm"
              className="h-11 w-full flex-nowrap gap-2 px-2 py-0 pointer-fine:h-9"
            >
              <SectionLink to={section.number}>
                <span className="w-8 flex-none text-muted-foreground">
                  {section.number}
                </span>{" "}
                <span className="min-w-0 flex-1 truncate">{section.name}</span>
              </SectionLink>
            </Item>
          </li>
        ))}
      </ul>
    </div>
  );
}

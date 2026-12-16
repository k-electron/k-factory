import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ColorScheme } from "../appearance";
import { specimenSection } from "../designLanguage";
import { isModifiedClick } from "../route";

/**
 * The parts the Design page (ticket 201) is built from: each section under the doc's number, a
 * named example inside it, and what a token comes to, read from the browser rather than written
 * here, so the page can never disagree with the app.
 */

/** Whether the Design page is shown light or dark, for what it opens over the page. */
export const SpecimenScheme = createContext<ColorScheme>("light");

/**
 * The class that shows a Sheet, Dialog, menu or Popover the Design page opens in the page's own
 * Light or Dark: they open at the end of the document, outside the page.
 */
export function useSpecimenScheme(): ColorScheme {
  return useContext(SpecimenScheme);
}

/**
 * What `read` finds on the element `ref` is put on, read again whenever the page switches
 * between Light and Dark.
 */
export function useComputed<T extends HTMLElement>(
  read: (element: T) => string,
): [RefObject<T | null>, string] {
  const ref = useRef<T>(null);
  const scheme = useSpecimenScheme();
  const [value, setValue] = useState("");
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again only when Light or Dark changes
  useLayoutEffect(() => {
    if (ref.current) setValue(read(ref.current));
  }, [scheme]);
  return [ref, value];
}

/** How the Design page goes to one of its places by its id, without adding to history. */
export const GoToSection = createContext<(id: string) => void>(() => {});

/**
 * A link to a place on the Design page by its id (ticket 266). A plain tap goes there as the
 * page does, replacing the address; one with a modifier key opens it as the browser would.
 */
export function SectionLink({
  to,
  ...props
}: Omit<ComponentProps<"a">, "href"> & { to: string }) {
  const goTo = useContext(GoToSection);
  return (
    <a
      {...props}
      href={`#${to}`}
      onClick={(event) => {
        props.onClick?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        if (isModifiedClick(event)) return;
        event.preventDefault();
        goTo(to);
      }}
    />
  );
}

/**
 * One section of the design language, headed by its number and name in the doc. Its number is
 * its address on the page, and its heading a link to it (ticket 266).
 */
export function Specimen({ number, children }: { number: string; children: ReactNode }) {
  const id = useId();
  const { name } = specimenSection(number);
  return (
    <section id={number} aria-labelledby={id} className="grid grid-cols-1 gap-3">
      <h3 id={id} className="font-medium">
        <SectionLink
          to={number}
          className="rounded-sm underline-offset-4 hover:underline"
        >
          <span className="text-muted-foreground tabular-nums">{number}</span> {name}
        </SectionLink>
      </h3>
      {children}
    </section>
  );
}

/** One named example inside a section: what it is, and the thing itself under it. */
export function Example({
  name,
  note,
  children,
}: {
  name: string;
  note?: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-2">
      <div>
        <p className="font-medium text-sm">{name}</p>
        {note && <p className="text-muted-foreground text-sm">{note}</p>}
      </div>
      {children}
    </div>
  );
}

/** A component the design language names that the app has no use for yet, and why. */
export function NotInTheApp({ name, why }: { name: string; why: string }) {
  return (
    <p className="text-muted-foreground text-sm">
      <span className="font-medium text-foreground">{name}</span>: {why}
    </p>
  );
}

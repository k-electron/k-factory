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

/** What a value shows until it is read: a space that holds its line, as a value will. */
const UNREAD = "\u00a0";

/**
 * What `read` finds on the element `ref` is put on, read again whenever the page switches
 * between Light and Dark. It is read in the render after the page draws, so until then it holds
 * a line: a value on a line of its own growing in then would push what is below past where an
 * address landed, and an iPhone keeps no section in place as the page grows above it.
 */
export function useComputed<T extends HTMLElement>(
  read: (element: T) => string,
): [RefObject<T | null>, string] {
  const ref = useRef<T>(null);
  const scheme = useSpecimenScheme();
  const [value, setValue] = useState(UNREAD);
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again only when Light or Dark changes
  useLayoutEffect(() => {
    if (ref.current) setValue(read(ref.current));
  }, [scheme]);
  return [ref, value];
}

/**
 * Takes the Design page to a place by its id, if it is drawn: the browser scrolls there itself,
 * smoothly or at once, to where the page's `scroll-padding-top` puts it, under the sticky bar.
 * Reading and the keyboard carry on from the place's own link, as a link within a page does.
 */
export function landAt(id: string, behavior: ScrollBehavior = "auto") {
  const place = document.getElementById(id);
  place?.querySelector<HTMLElement>(`a[href="#${id}"]`)?.focus({ preventScroll: true });
  place?.scrollIntoView({ block: "start", behavior });
}

/**
 * Goes to a place on the Design page by its id (ticket 266, issue 759), smoothly, and at once
 * under reduced motion (the page's `scroll-smooth`). The address is replaced rather than added
 * to history, so Back and Up still leave the page in one step (3.1); a place not drawn yet is
 * landed at as the page draws it (issue 407).
 */
export function goToSection(id: string) {
  window.history.replaceState(window.history.state, "", `#${encodeURI(id)}`);
  landAt(id);
}

/**
 * A link to a place on the Design page by its id (ticket 266). A plain tap goes there as the
 * page does, replacing the address; one with a modifier key opens it as the browser would.
 */
export function SectionLink({
  to,
  ...props
}: Omit<ComponentProps<"a">, "href"> & { to: string }) {
  return (
    <a
      {...props}
      href={`#${to}`}
      onClick={(event) => {
        props.onClick?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        if (isModifiedClick(event)) return;
        event.preventDefault();
        goToSection(to);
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
    <section id={number} aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="font-medium">
        <SectionLink
          to={number}
          className="rounded-sm underline-offset-4 hover:underline"
        >
          <span className="text-muted-foreground">{number}</span> {name}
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
    <div className="flex flex-col gap-2">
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

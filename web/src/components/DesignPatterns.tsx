import { CircleAlert, Plus, Square } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { HostView } from "../api";
import { routePath } from "../route";
import { Callout } from "./Callout";
import { ConfirmDelete } from "./DesignComponents";
import { Example, Specimen, useSpecimenScheme } from "./DesignSpecimen";
import { Figure, Ink, TILE, TileLabel, TileStatus } from "./Figure";
import { FolderView } from "./FolderPicker";
import { HostNotice } from "./HostNotice";
import { HostContext } from "./hostContext";
import { WaitingNotice } from "./WaitingNotice";

/** Design language 3: one example of each pattern, built from the same components. */
export function DesignPatterns() {
  const scheme = useSpecimenScheme();
  const address = routePath({ page: "design" });
  return (
    <>
      <Specimen number="3.1">
        <Example
          name="This page"
          note="One level down in Settings, with an address of its own. Up and the phone's Back both return to Settings."
        >
          <p className="font-mono text-code">{address}</p>
        </Example>
      </Specimen>
      <Specimen number="3.2">
        <Example
          name="A notice over the page"
          note="Waiting lies over the Chat view rather than pushing it down."
        >
          <div className="relative h-40 overflow-hidden rounded-xl border bg-muted">
            <WaitingNotice waiting onAnswer={() => {}} />
          </div>
        </Example>
      </Specimen>
      <Specimen number="3.3">
        <States />
      </Specimen>
      <Specimen number="3.4">
        <Example
          name="Confirm only what can't be undone"
          note="A Move happens at once; a delete names its item first."
        >
          <SampleRow title="Dark mode" detail="On Spec">
            <ConfirmDelete />
          </SampleRow>
        </Example>
      </Specimen>
      <Specimen number="3.5">
        <Example
          name="An edit saves on its own"
          note="No Save button: it saves as you leave it."
        >
          <Field>
            <FieldLabel htmlFor="design-saves">Title</FieldLabel>
            <Input id="design-saves" defaultValue="Dark mode" />
            <FieldDescription>A sample: it is kept on this page only.</FieldDescription>
          </Field>
        </Example>
      </Specimen>
      <Specimen number="3.6">
        <Example
          name="Every drag has a tap"
          note="A chip drags to its next Stage; Move to in its sheet does the same Move."
        >
          <SampleRow title="Faster sync" detail="On Grill">
            <Select defaultValue="grill">
              <SelectTrigger
                aria-label="Stage of Faster sync"
                className="w-32 pointer-coarse:data-[size=default]:h-11"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={scheme}>
                <SelectItem value="grill">Grill</SelectItem>
                <SelectItem value="spec">Spec</SelectItem>
              </SelectContent>
            </Select>
          </SampleRow>
        </Example>
      </Specimen>
      <Specimen number="3.7">
        <Example
          name="What it is doing, and how to step in"
          note="A Session's state on its row, with its controls beside it."
        >
          <SampleRow
            title={
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full bg-status-live"
                />
                Grill
              </span>
            }
            detail="Running"
          >
            <Button variant="outline" size="sm" className="pointer-coarse:h-11">
              <Square /> Close Session
            </Button>
          </SampleRow>
        </Example>
      </Specimen>
      <Specimen number="3.8">
        <Example name="A list, its create action under it">
          <ul aria-label="Sample Ideas" className="flex flex-col gap-2">
            <li>
              <SampleRow title="Faster sync" detail="Idea queue" />
            </li>
            <li>
              <SampleRow title="Dark mode" detail="Idea queue" />
            </li>
          </ul>
          <Button variant="outline" className="w-fit pointer-coarse:h-11">
            <Plus /> Add Idea
          </Button>
        </Example>
        <Example
          name="A stat tile"
          note="A quiet block for a number checked first: its status word under it, and only the figure in its line in ink."
        >
          <Card className={TILE}>
            <TileLabel dot="bg-status-live">Sessions</TileLabel>
            <Figure value="2" rest="of 3" className="text-display" />
            <TileStatus>Working</TileStatus>
            <CardDescription className="text-xs">
              <Ink words="Your turn on 1" />
            </CardDescription>
          </Card>
        </Example>
      </Specimen>
      <Specimen number="3.9">
        <Example
          name="Pick up where you left off"
          note="This page's address opens it on any Device; each Device keeps its own Appearance, which Light and Dark here leave alone."
        >
          <p className="font-mono text-code">{address}</p>
        </Example>
      </Specimen>
      <Specimen number="3.10">
        <Feedback />
      </Specimen>
      <Specimen number="3.11">
        <Example
          name="One folder at a time"
          note="The folder shown is the one picked; each folder above it is a tap back up."
        >
          <FolderView
            className="h-64"
            read={{ listing: SAMPLE_FOLDERS }}
            workspaces={[{ name: "Alpha app", folder: "/home/owner/code/alpha" }]}
            onGo={() => {}}
            onRetry={() => {}}
          />
        </Example>
      </Specimen>
      <Specimen number="3.12">
        <Example
          name="Surface, never mark"
          note="Decoration means nothing, so it goes only where it can't be read as meaning."
        >
          <ul className="flex flex-col gap-1 text-sm">
            {DECORATION.map(({ where, places }) => (
              <li key={where}>
                <span className="font-medium">{where}:</span>{" "}
                <span className="text-muted-foreground">{places}</span>
              </li>
            ))}
          </ul>
        </Example>
      </Specimen>
    </>
  );
}

/** Design language 3.12: where decoration goes, and where it never goes. */
const DECORATION = [
  {
    where: "Goes on",
    places:
      "page backgrounds, a tappable card's or chip's hover and press, a sheet's header, the TopBar's hairline and a running Session's light along it, an empty state's illustration, a page's first draw",
  },
  {
    where: "Never on",
    places:
      "dots, icons, badges, status text, counts, a chip's border, page notices, Callouts, AlertDialogs, the TUI view, the Chat view",
  },
];

/** A folder as the picker lists it, with one folder that has a Workspace, both of them repos. */
const SAMPLE_FOLDERS = {
  path: "/home/owner/code",
  parent: "/home/owner",
  root: "/home/owner",
  repo: false,
  folders: [
    { name: "alpha", path: "/home/owner/code/alpha", repo: true },
    { name: "beta", path: "/home/owner/code/beta", repo: true },
  ],
};

/** A row of a sample list, with what acts on it beside it. */
function SampleRow({
  title,
  detail,
  children,
}: {
  title: ReactNode;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>{title}</ItemTitle>
        <ItemDescription>{detail}</ItemDescription>
      </ItemContent>
      {children && <ItemActions>{children}</ItemActions>}
    </Item>
  );
}

const STATES = {
  loading: "Loading",
  empty: "Empty",
  failed: "Failed",
} as const;
type State = keyof typeof STATES;

/** One list in each of its states, in the same space, so switching shifts nothing below. */
function States() {
  const [state, setState] = useState<State>("loading");
  return (
    <Example name="A list in each state" note="Each has its own content and a next step.">
      <ToggleGroup
        type="single"
        variant="outline"
        aria-label="State"
        value={state}
        onValueChange={(value) => value && setState(value as State)}
        className="w-full"
      >
        {(Object.entries(STATES) as [State, string][]).map(([value, label]) => (
          <ToggleGroupItem
            key={value}
            value={value}
            className="flex-1 pointer-coarse:min-h-11"
          >
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex h-40 flex-col rounded-lg border p-3">
        {state === "loading" && (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        )}
        {state === "empty" && (
          <Empty className="p-0">
            <EmptyHeader>
              <EmptyTitle>No Ideas yet</EmptyTitle>
              <EmptyDescription>Add one to start its line.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {state === "failed" && (
          <Alert variant="destructive" role="alert">
            <CircleAlert />
            <AlertTitle>Couldn't read the Ideas</AlertTitle>
            <AlertDescription>
              The Host can't be reached.
              <Button variant="outline" size="sm" className="mt-2 pointer-coarse:h-11">
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </div>
    </Example>
  );
}

/** How long ago the sample's Host was last read, so its notice shows the data's age. */
const SAMPLE_AGE_MS = 2 * 60_000;

/** A failed action's Callout at its control, beside a page notice that lasts. */
function Feedback() {
  const scheme = useSpecimenScheme();
  const [error, setError] = useState<string>();
  // The app's own Host notice, as it shows when the Host was last read a while ago.
  const [lostHost] = useState<HostView>(() => ({
    lost: true,
    readAt: Date.now() - SAMPLE_AGE_MS,
    retry: () => {},
  }));
  return (
    <>
      <Example
        name="Situational feedback"
        note="About what you just did: a Callout at its control, until it works or is dismissed."
      >
        <Callout error={error} className={scheme}>
          <Button
            variant="outline"
            className="w-fit pointer-coarse:h-11"
            onClick={() =>
              setError("Couldn't move the Idea. The Host can't be reached; try again.")
            }
          >
            Move to Spec
          </Button>
        </Callout>
      </Example>
      <Example name="A page notice" note="About a state that lasts: a flat band, no ×.">
        <HostContext value={lostHost}>
          <HostNotice />
        </HostContext>
      </Example>
    </>
  );
}

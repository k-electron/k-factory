import { CircleAlert, CircleDot, Ellipsis, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { SessionPolicy } from "../../../src/shared/pipeline.ts";
import { endingWords } from "../ending";
import { PLAN_LINES } from "../meters";
import type { SessionView } from "../route";
import { STATUS, type StatusName } from "../status";
import {
  AppSheet,
  AppSheetBody,
  AppSheetContent,
  AppSheetDescription,
  AppSheetHeader,
  AppSheetTitle,
} from "./AppSheet";
import { Callout } from "./Callout";
import { Example, NotInTheApp, Specimen, useSpecimenScheme } from "./DesignSpecimen";
import { Figure } from "./Figure";
import { FoldTrigger } from "./FoldTrigger";
import { HostButton } from "./HostWait";
import { ListRow, RowFix } from "./ListRow";
import { levelOf, levelTone, Meter, meterNumber } from "./Meter";
import { SessionPolicyField } from "./SessionPolicyField";
import { StatusBadge } from "./StatusBadge";
import { ViewSwitch } from "./ViewSwitch";

/** Design language 2: each component for its job, in its states. Nothing here acts. */
export function DesignComponents() {
  return (
    <>
      <Specimen number="2.1">
        <Places />
      </Specimen>
      <Specimen number="2.2">
        <StatusAndFeedback />
      </Specimen>
      <Specimen number="2.3">
        <ChoosingAndActing />
      </Specimen>
      <Specimen number="2.4">
        <CollectionsAndInput />
      </Specimen>
    </>
  );
}

function Places() {
  const scheme = useSpecimenScheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  return (
    <>
      <Example
        name="Page"
        note="This page: a TopBar with Up, its name and what it belongs to."
      />
      <Example
        name="Sheet"
        note="The detail of one thing and its actions, over its list."
      >
        <Button
          variant="outline"
          className="w-fit pointer-coarse:h-11"
          onClick={() => setSheetOpen(true)}
        >
          Open a Sheet
        </Button>
        <AppSheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <AppSheetContent className={scheme}>
            <AppSheetHeader>
              <AppSheetTitle>Dark mode</AppSheetTitle>
              <AppSheetDescription>An Idea on the Spec Stage</AppSheetDescription>
            </AppSheetHeader>
            <AppSheetBody>
              <p className="text-sm">
                From the bottom on a phone, from the right on a wide screen. Swipe down or
                Close to dismiss.
              </p>
            </AppSheetBody>
          </AppSheetContent>
        </AppSheet>
      </Example>
      <Example name="Dialog" note="Creating something small that doesn't exist yet.">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-fit pointer-coarse:h-11">
              Open a Dialog
            </Button>
          </DialogTrigger>
          <DialogContent className={scheme}>
            <DialogHeader>
              <DialogTitle>New Stage</DialogTitle>
              <DialogDescription>A sample: nothing is added.</DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor="design-dialog-name">Name</FieldLabel>
              <Input id="design-dialog-name" placeholder="Security review" />
            </Field>
            <DialogFooter>
              <DialogClose asChild>
                <Button>Add Stage</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Example>
      <Example name="AlertDialog" note="A choice that can't be undone, naming the item.">
        <ConfirmDelete />
      </Example>
      <Example
        name="Popover"
        note="The detail behind a glanceable value, opened by a tap."
      >
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-fit pointer-coarse:h-11">
              Open a Popover
            </Button>
          </PopoverTrigger>
          <PopoverContent className={scheme}>
            <p className="font-medium text-sm">Context fill</p>
            <p className="text-muted-foreground text-sm">
              How much of the model's window this Session's conversation takes.
            </p>
          </PopoverContent>
        </Popover>
      </Example>
      <Example name="DropdownMenu" note="Three or more secondary actions on one thing.">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="More"
              className="pointer-coarse:size-11"
            >
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className={scheme}>
            <DropdownMenuItem className="pointer-coarse:min-h-11">
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem className="pointer-coarse:min-h-11">
              Recover
            </DropdownMenuItem>
            <DropdownMenuItem className="pointer-coarse:min-h-11">
              Copy link
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Example>
      <NotInTheApp
        name="Tooltip"
        why="names an icon button on a fine pointer, never anything the Owner needs. Not in the app yet."
      />
      <NotInTheApp
        name="HoverCard, ContextMenu, Command"
        why="not used. A phone has no hover or right-click, and there is no search yet."
      />
    </>
  );
}

function StatusAndFeedback() {
  const scheme = useSpecimenScheme();
  const [error, setError] = useState<string>();
  return (
    <>
      <Example
        name="Badge"
        note="A state from the one set, in its colour role's quiet pair, with its mark: the Status table. An outline Badge is a label, never a state."
      >
        <div className="flex flex-wrap gap-2">
          {(Object.keys(STATUS) as StatusName[]).map((state) => (
            <StatusBadge key={state} state={state} />
          ))}
          <Badge variant="outline">Model: opus</Badge>
        </div>
      </Example>
      <Example name="Alert" note="A state that lasts, which the Owner should act on.">
        <Alert role="status">
          <AlertTitle>Claude Code has exited</AlertTitle>
          <AlertDescription>
            {endingWords({ kind: "exited", code: 0, signal: null })}
          </AlertDescription>
        </Alert>
        <Alert variant="destructive" role="alert">
          <CircleAlert />
          <AlertTitle>The Update failed</AlertTitle>
          <AlertDescription>
            The tests didn't pass, so the Host runs what it had.
          </AlertDescription>
        </Alert>
      </Example>
      <Example
        name="Callout"
        note="A failed action, at its control, until fixed or dismissed."
      >
        <Callout error={error} className={scheme}>
          <Button
            variant="outline"
            className="w-fit pointer-coarse:h-11"
            onClick={() =>
              setError(
                "Couldn't save the title. The Host can't be reached; it's kept here until you try again.",
              )
            }
          >
            Save a title
          </Button>
        </Callout>
      </Example>
      <Example
        name="Meter"
        note="A level against a limit: here plan usage, by its lines. Inline in a row, as ticks, the unlit ones dots."
      >
        <ul className="flex flex-col gap-2">
          {[null, 40, 80, 95].map((value) => (
            <li key={String(value)} className="flex items-center gap-3 text-sm">
              <Meter
                value={value}
                lines={PLAN_LINES}
                aria-label="Plan usage"
                aria-valuetext={meterNumber(value)}
                className="w-32"
              />
              <Meter
                value={value}
                lines={PLAN_LINES}
                variant="ticks"
                aria-label="Plan usage, as ticks"
                aria-valuetext={meterNumber(value)}
              />
              <Figure
                value={meterNumber(value)}
                tone={levelTone(levelOf(value, PLAN_LINES))}
              />
            </li>
          ))}
        </ul>
      </Example>
      <Example
        name="Meter, as a progress bar"
        note="With no lines, a task with a known end that takes a while: an Update's steps."
      >
        <Meter
          value={67}
          aria-label="Building and testing, step 2 of 3"
          className="w-32"
        />
      </Example>
      <Example
        name="Spinner"
        note="An unknown wait of a few seconds, in place of the result."
      >
        <Spinner />
      </Example>
      <Example
        name="Skeleton"
        note="A page or list whose layout is known, while it loads."
      >
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Example>
      <Example name="Empty" note="Says why it is empty and offers what fills it.">
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyTitle>No Ideas yet</EmptyTitle>
            <EmptyDescription>
              An Idea waits here until it moves to a Stage.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" className="pointer-coarse:h-11">
              <Plus /> Add Idea
            </Button>
          </EmptyContent>
        </Empty>
      </Example>
      <NotInTheApp
        name="Toast"
        why="not used. Results show beside their control, lasting states in the page."
      />
    </>
  );
}

function ChoosingAndActing() {
  const scheme = useSpecimenScheme();
  const [view, setView] = useState<SessionView>("chat");
  const [smart, setSmart] = useState(true);
  const [compact, setCompact] = useState(true);
  const [policy, setPolicy] = useState<SessionPolicy>("continue");
  return (
    <>
      <Example
        name="Button"
        note="Default for the one primary action; the rest step back. Destructive is only the confirm inside its AlertDialog."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button className="pointer-coarse:h-11">Start Session</Button>
          <Button variant="outline" className="pointer-coarse:h-11">
            Carry on
          </Button>
          <Button variant="secondary" className="pointer-coarse:h-11">
            Not now
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Add"
            className="pointer-coarse:size-11"
          >
            <Plus />
          </Button>
          <ConfirmDelete />
          <Button disabled className="pointer-coarse:h-11">
            Saved
          </Button>
          {/* Busy a second on (3.4): words kept, a Spinner before them or for their icon. */}
          <HostButton busy className="pointer-coarse:h-11">
            Save
          </HostButton>
          <HostButton busy variant="outline" className="pointer-coarse:h-11">
            <RotateCcw /> Carry on
          </HostButton>
        </div>
      </Example>
      <Example
        name="ToggleGroup"
        note="The same thing shown differently. A Session's view switch floats in a pill, its chosen fill gliding to the other."
      >
        <ViewSwitch view={view} onChange={setView} keyless className="w-fit" />
      </Example>
      <Example name="Tabs" note="Sibling sections of different content in one place.">
        <Tabs defaultValue="build">
          <TabsList className="w-full">
            <TabsTrigger value="build">Build</TabsTrigger>
            <TabsTrigger value="small">Small</TabsTrigger>
          </TabsList>
          <TabsContent value="build" className="text-muted-foreground text-sm">
            Grill, Spec, Tickets and Implement.
          </TabsContent>
          <TabsContent value="small" className="text-muted-foreground text-sm">
            Grill, then Implement on its own line.
          </TabsContent>
        </Tabs>
      </Example>
      <Example name="RadioGroup" note="Two to five options that each need a line.">
        <SessionPolicyField
          value={policy}
          onChange={setPolicy}
          lines={{
            fresh: "Starts a new Claude conversation.",
            continue: "Carries on the Idea's last conversation.",
          }}
        />
      </Example>
      <Example name="Select" note="One of many, or where space is short.">
        <Select defaultValue="spec">
          <SelectTrigger
            aria-label="Stage"
            className="w-48 pointer-coarse:data-[size=default]:h-11"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className={scheme}>
            <SelectItem value="grill">Grill</SelectItem>
            <SelectItem value="spec">Spec</SelectItem>
            <SelectItem value="tickets">Tickets</SelectItem>
          </SelectContent>
        </Select>
      </Example>
      <Example name="Switch" note="An on or off setting that applies at once.">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Switch id="design-smart" checked={smart} onCheckedChange={setSmart} />
            <Label htmlFor="design-smart">Smart typing</Label>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="design-off" disabled />
            <Label htmlFor="design-off">Unavailable</Label>
          </div>
        </div>
      </Example>
      <Example
        name="Checkbox"
        note="An option that applies with the action beside it, as a Move's Compact first does."
      >
        <div className="flex items-center gap-3">
          <Checkbox
            id="design-compact"
            checked={compact}
            onCheckedChange={(c) => setCompact(c === true)}
          />
          <Label htmlFor="design-compact">Compact first</Label>
        </div>
      </Example>
      <Example
        name="Collapsible"
        note="A section the Owner folds away, from the one fold row: FoldTrigger."
      >
        <Collapsible>
          <FoldTrigger>
            <span className="font-medium">Done</span>
            <span className="ml-auto text-muted-foreground text-xs">2</span>
          </FoldTrigger>
          <CollapsibleContent>
            <ul className="flex flex-col gap-1 pl-6 text-sm">
              <li>Faster sync</li>
              <li>Dark mode</li>
            </ul>
          </CollapsibleContent>
        </Collapsible>
      </Example>
    </>
  );
}

function CollectionsAndInput() {
  const scheme = useSpecimenScheme();
  return (
    <>
      <Example name="Card" note="A top-level thing the Owner goes into, in a grid.">
        <Card className="gap-1 py-4">
          <CardHeader className="px-4">
            <CardTitle>my-app</CardTitle>
            <CardDescription>1 Waiting · 4 Ideas</CardDescription>
          </CardHeader>
        </Card>
      </Example>
      <Example
        name="Item"
        note="A row of a short list, as ListRow: the whole row one link or button, pressable, an action beside it, a state trailing its words, and a problem's fix behind its filled button."
      >
        <ItemGroup aria-label="Sample rows">
          <ListRow
            asChild
            action={
              <Button variant="ghost" size="sm" className="pointer-coarse:h-11">
                Change
              </Button>
            }
          >
            <button type="button">
              <ItemMedia>
                <CircleDot aria-hidden className="size-4 text-muted-foreground" />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="block truncate">Issue #12</ItemTitle>
                <ItemDescription className="truncate">Add a theme switch</ItemDescription>
              </ItemContent>
            </button>
          </ListRow>
          <ListRow>
            <ItemContent className="min-w-0">
              <ItemTitle>
                <span className="min-w-0 truncate">Session at Grill · Opus</span>
                <StatusBadge state="waiting" />
              </ItemTitle>
              <ItemDescription>2 min ago</ItemDescription>
            </ItemContent>
          </ListRow>
          <ListRow className="relative">
            <ItemContent className="min-w-0">
              <ItemTitle>
                <span className="min-w-0 truncate">Session at Build · Opus</span>
                <span className="shrink-0 text-muted-foreground">
                  {STATUS.exited.label}
                </span>
              </ItemTitle>
            </ItemContent>
            <ItemActions className="shrink-0">
              <RowFix
                label="Carry on…"
                title="Export to CSV"
                why={endingWords({ kind: "exited", code: 1, signal: null })}
                className={scheme}
              >
                <Button variant="outline">Open Session</Button>
                <HostButton>
                  <RotateCcw /> Carry on
                </HostButton>
              </RowFix>
            </ItemActions>
          </ListRow>
        </ItemGroup>
      </Example>
      <Example name="Separator" note="Between sections where space alone isn't enough.">
        <Separator />
      </Example>
      <Example
        name="ScrollArea"
        note="A panel's own scroll, such as the Pipeline panel beside the Session."
      >
        <ScrollArea className="w-full whitespace-nowrap rounded-lg border">
          <div className="flex w-max gap-2 p-3">
            {["Grill", "Spec", "Tickets", "Implement", "Review", "Merge", "Retro"].map(
              (stage) => (
                <Badge key={stage} variant="outline">
                  {stage}
                </Badge>
              ),
            )}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </Example>
      <Example
        name="A long list's foot"
        note="A list or sheet that scrolls in its own box fades at its foot while more is below: scroll-fade."
      >
        <ul
          aria-label="Sample files"
          className="max-h-40 overflow-y-auto scroll-fade rounded-lg bg-shade-inset py-1"
        >
          {["App.tsx", "api.ts", "index.css", "main.tsx", "route.ts", "status.ts"].map(
            (file) => (
              <li key={file} className="flex h-8 items-center px-3 font-mono text-code">
                {file}
              </li>
            ),
          )}
        </ul>
      </Example>
      <Example
        name="Field, Input, Textarea"
        note="A label above, a description or error below."
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="design-title">Title</FieldLabel>
            <Input id="design-title" defaultValue="Dark mode" />
            <FieldDescription>What the Idea is, in a few words.</FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="design-empty">Name</FieldLabel>
            <Input id="design-empty" aria-invalid />
            <FieldError>Give it a name.</FieldError>
          </Field>
          <Field data-disabled>
            <FieldLabel htmlFor="design-disabled">Folder</FieldLabel>
            <Input id="design-disabled" disabled defaultValue="~/code/my-app" />
          </Field>
          <Field>
            <FieldLabel htmlFor="design-notes">Notes</FieldLabel>
            <Textarea id="design-notes" rows={3} />
          </Field>
        </FieldGroup>
      </Example>
      <Example
        name="Compose field"
        note="A message to a Session, under its Chat view only, with Send beside it."
      />
      <NotInTheApp name="Table" why="not used. It doesn't fit a phone." />
    </>
  );
}

/** Delete's confirmation as the app asks it: the item named, and what each button does. */
export function ConfirmDelete() {
  const scheme = useSpecimenScheme();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="w-fit text-status-danger pointer-coarse:h-11"
        >
          Delete Idea
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className={scheme}>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “Dark mode”?</AlertDialogTitle>
          <AlertDialogDescription>
            The Idea and its History go. A sample: nothing is deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction variant="destructive">Delete Idea</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

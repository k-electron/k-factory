import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { NoIdeasPicture } from "./EmptyPicture";

/**
 * A new Workspace's empty Pipeline (ticket 248, design language 3.3): in the Idea queue, where
 * the first chip will go (above the add form on a phone, ticket 517; under it on a wide board), a
 * picture of an empty line waiting for a chip, a Display title and what goes here. The add form
 * beside it is its one action, so it offers no second.
 * It is one of the board's gliding pieces: as the first Idea arrives it fades out where it was,
 * the chip fades in and what is below slides up (ticket 188), so nothing jumps.
 */
export function NoIdeasYet() {
  return (
    <Empty data-glide="empty:ideas" className="gap-3 p-3 md:p-3">
      <EmptyHeader>
        <EmptyMedia className="max-w-full">
          <NoIdeasPicture />
        </EmptyMedia>
        <EmptyTitle className="font-semibold text-2xl tracking-display">
          No Ideas yet
        </EmptyTitle>
        <EmptyDescription>Drop an Idea in the queue to start its Flow.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

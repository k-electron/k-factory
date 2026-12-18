# Retro: the dashboard design study files its issues (research 828)

## What happened

A study of a dense, calm shadcn dashboard for AI agent analytics was compared with main at
8aec870. It became one research issue (#828) with twelve sub-issues: seven direct fixes and five
grills, put first in `docs/roadmap/order.txt`, and a write-up in
`docs/research/agent-dashboard-design-study.md`. The Owner settled two calls on the way: the TopBar
title stays 16px, and shadows go only on floating layers.

## Went well

- Most findings were drift from rules already written (motion tokens, radius tokens, the Meter),
  so most work is deletion, sized direct.
- Each issue carries the Owner's rule to keep the codebase tight: reuse what is in `ui/`, prefer
  reputable libraries, delete duplicates rather than wrap them.

## Went badly

- The reference's CSS could not be fetched, so its values came from zoomed screenshots and are
  approximate; its motion was watched, not timed.

## Drift

- **UX:** the design language says the TopBar title is larger than the 16px it renders, and the
  specimen's "Missing" badge differs from Home's. Both are filed (#832, #836).
- **Docs:** `docs/design-language.md` is untrue on the title size until #832 merges.
- **Branches:** this branch is deleted with its merge.

## Change for next time

A study of an outside reference describes its ideas on their own merits and never names or links
the reference in the repo.

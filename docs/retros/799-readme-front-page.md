# Retro: the README as one front page (#799)

Feature work, grill route ([grill](../grills/2026-12-17-readme-front-page.md)).

## What happened

The README is rewritten whole, in the Owner's order: what k-factory is, getting started, a closer
look (the walkthroughs, what it does, how it works with a fuller architecture diagram, security),
and working on this repo. Status and acknowledgements are new.

## What went well

- The README's own tests held the parts that must not drift: the one line, setup's commands,
  the badges, the licence, the pictures and the walkthroughs.

## What went wrong

- The README had grown a section at a time, and the walkthrough was added on top as a section of
  its own. A change to a front page should read the page whole, not only the section it adds.

## What to keep in mind

- `docs/agents/docs.md` now lists the README's sections in order, so the next change knows where
  its words go.

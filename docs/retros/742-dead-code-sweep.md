# Retro: issue 742, the dead-code and over-export sweep (this PR)

**Went well**

- A small script listed every export no other file names (89 across 58 files); dropping the
  keyword was mechanical, and typecheck plus lint proved nothing outside used them.
- The one behaviour change got its Red first: the Design page spec now checks that Up leaves
  history as long as it found it. It failed on the old Up (3 entries, wanted 2) and passes now.

**Went badly**

- The first run of the phone spec hit a 404: a fresh worktree has no `dist/web`, so the spec
  needs `vite build` first. Easy to forget when only e2e changes.

**What review found** (one pass, standards and spec, from a fresh read of the diff)

- Standards: `isModifiedClick` checks the same four keys every copy did, and DesignSpecimen keeps
  its own button check, so no click behaves differently.
- Spec: four more doc comments sat on the wrong declaration (`api.ts` twice, `github.ts`,
  `IdeaSheet.tsx`); moved onto what they describe.

**Findings that affect real use:** the Design page's Up added a history entry when the page was
opened by its address; fixed.

**Did the UX drift?** No, apart from that fix, which brings the page in line with design language
3.1.

**Did the docs drift?** ADR 0041 named the removed `narrow` prop; updated. The branch and
worktree go with the merge.

**Change**

- None.

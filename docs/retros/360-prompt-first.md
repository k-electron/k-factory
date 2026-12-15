# Retro: ticket 360, a Stage's editor leads with its Prompt, and a Route's target is a Combobox (this PR)

**Went well**

- A direct change, on top of #264's branch, since the Place it moves is #264's Combobox. The
  Prompt now leads the editor. Name, Place in the Pipeline and Remove Stage sit together under
  "This Stage" at the foot, a fieldset whose legend names the group for a screen reader.
- A Route's target and New Route's use one `RouteTarget`, built the way the Place and Move to
  build their Comboboxes: a Filter, an empty line, and rows 44 px tall on touch. A pick that
  saves waits for the Host; New Route's pick doesn't, since nothing is saved until Add Route.

**Went badly**

- The Red's target test picked Review's second Route, which already goes to Implement, so
  picking Implement saved nothing new. It now picks the first, Merged, which goes to Retro.
- `pnpm <script>` in a worktree re-links the shared node_modules (pnpm's check before a script
  sees another project folder) and reruns node-pty's build. Its native build was untouched.
  Typechecks in worktrees now call `tsc` directly.
- CI caught a race in the target test, once in six runs here too: the New Route target's words
  were filled into the first list's Filter while that list was still closing, so the new list
  never narrowed. The test now waits for the first Filter to go and the new one to take focus.
  It was the test's fault: the Owner types into the list they have just opened.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the old Select-based `TargetItems` is gone rather than kept beside the Combobox.
  The Callout moved inside `RouteTarget`, so it still points at the trigger. No new dependency.
- Spec: the Prompt is in a 390 px phone's first screen, above Session policy and before the Name;
  typing "imp" leaves Implement alone, and picking it saves; Name, Place and Remove Stage are
  under "This Stage" at the foot; Storyboard 16's walk passes at its budget of 4.

**Findings that affect real use:** none filed.

**Did the UX drift?** Storyboard 16's step 3 now matches as designed, apart from the shades of
#356; its #360 gap is closed.

**Did the docs drift?** The guide's "Edit a Stage" follows the editor's order, and its
screenshot shows the Prompt first.

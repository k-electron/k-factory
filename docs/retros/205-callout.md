# Retro: #205, a failed action says why at its own control (PR #208)

**Went well**

- One `Callout` replaced the shared error box in 11 components, and the scan test in `test/callout.test.ts` keeps a bare error box from coming back.
- The Spec review found two real gaps before merge: Move down had no Callout, and Remove Stage's dialog closed before its request landed.

**Went badly**

- The first demo recorded the after build on both sides, because it built its own path instead of using `webDir()`. The compare video looked identical and I only saw it by checking frames.
- `test/recovery.test.ts` failed 2 of 4 full runs while passing alone every time. Filed as #207 rather than fixed, so the full suite is less trustworthy until then.
- shadcn's `PopoverAnchor` overwrote the control's `data-slot`, which broke the motion test in a way that looked unrelated.

**UX drift:** no. 3.10 covered every case except a card's failed read of its own data, which the PR added.

**Change**

- New demo files take the web build from `webDir()` (33 older ones still build their own path, which only matters for a `--before` recording); check a compare video's two sides differ before publishing it.

This retro is in the first PR after the merge it covers (catch-up demos).

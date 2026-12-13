# Retro: issue 385, the Storyboards answer a Waiting dialog in the terminal (this PR)

**Went well**

- One search for the Answer card, Send answer and #352 across `docs/` found every place that
  designed a dialog answered from the Reading view: Storyboards 2, 3, 4, 11 and 19. The design
  language, the guide and the ADRs already said what the Owner wants (§3.2's Waiting row, ADR
  0035), so only the as-designed columns moved back to the terminal.
- Storyboard 3 keeps its shape: the notice with Answer in terminal is step 2's primary, step 3
  is the key row #262 makes whole, step 4 is the Live light where the Owner answered. Its budget
  is 3 taps from Home as designed, against 7 as built.
- Nothing came out of the Compose field: a question Claude Code asks in plain text is still
  answered there (Storyboard 4).

**Went badly**

- Storyboard 3 was drawn with the Answer card as its centre, after ADR 0035 had recorded the
  Owner's choice. Its step 2 even cited ADR 0047's questions for a RadioGroup the ADR before it
  had ruled out.
- No Red commit: a docs-only change has no behaviour to fail first.

**What review found**

- See the PR's Review section.

**UX drift:** a Storyboard designed against an accepted ADR. Nothing checks that a Storyboard's
as-designed column agrees with the ADRs it crosses; the outside review is where it should be
caught, by reading the ADRs on the places its Intent crosses.

**Way through:** Intent 3 goes from a designed 2 taps to 3, and Intent 4's dialog turn from 1 to
3; both stay under their as-built counts.

**Did the docs drift?** Yes, this was the drift: five Storyboards promised what the Owner had
turned down. #178's body is corrected on the tracker. The branch and worktree go with the merge.

**Change**

- Before a Storyboard designs a step that changes how an Intent works, read the ADRs on that
  place (for the Session page, ADR 0025 and 0035) and say in the step which one it keeps.

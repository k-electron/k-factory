# Grill: Workspace settings lists only its Overrides (#357)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #357 and its comments, Storyboards 15 and 16 with their Gaps
tables, design language §1.6, §2 ("Choosing a value", "A pick that acts") and §2.3, ADRs 0041,
0047, 0048 and 0055, the outside review of Storyboards 14 to 17, and the code on `main`. The
calls the agent made are marked **(call)**.

## Questions and answers

1. **What does the sheet list under Launch options for this Workspace?** Only the Stages that
   have an Override here, in the Pipeline's order, each its three Selects under the Stage's name;
   with none, "Every Stage follows the Pipeline." (#357, Storyboard 15 step 2). A line under the
   heading says running Sessions keep the options they started with, since an Override applies
   only to Sessions started after it.
2. **How does the Owner add one?** `Override a Stage`, a Combobox of the Stages with no row
   (§2.3: 14 today, 42 at three times, past about ten). Picking one adds its row in place at the
   Pipeline's values: a pick that acts (§2), since the row overrides nothing until a value is
   picked and the sheet has no default Button to give a verb Button. **(call)** The trigger is
   an outline Button with a plus that names the verb, not a Select-like trigger with a chevron:
   it opens a list but its pick is an action, and the design language's Combobox row now says
   so. It is a HostButton, off while the Host is lost, as Storyboard 15's Offline branch asks.
3. **Where does a picked row live before a value is chosen?** **(call)** In the sheet alone. It
   saves nothing, so closing the sheet drops it; the Host never holds an empty Override.
4. **What does each item in the list say?** Its name and a quiet line, "Follows opus · high ·
   default", the Pipeline's values it would override (§2, "each item's quiet line says what picking
   it does").
5. **Does the filter take focus as the list opens?** Not on touch, so a phone's keyboard stays
   down until the Owner taps it; from a mouse or keys it does. That is Base UI's own behaviour in
   the Combobox ticket 438 brought in, which this sheet reuses rather than a second copy
   **(call)**: the first version of this branch ported its own before 438 merged.
6. **How does a row go?** Picking "Pipeline (…)" for a Stage's last overridden option takes the
   Override off and its row with it; the rows below glide (§1.6 rule 4).
7. **What does a Select's Pipeline value read?** "Pipeline (opus)", in place of "Global (opus)":
   the GLOSSARY's word for what the value comes from. The same fields serve the Stage editor,
   whose Global label had the same fault.
8. **The outside review: three Selects in a row truncate on a phone.** They stack one a row on a
   phone, each its label above, and sit side by side from 768 px. **(call)** The change is in the
   shared Launch options fields, so Storyboard 16's Stage editor stacks too, and its Gaps row
   (filed against #360, which doesn't name it) goes.
9. **The outside review: Effort as a ToggleGroup?** No **(call)**: Effort has six levels
   (default, low, medium, high, xhigh, max), seven with the Pipeline's value, past §2.3's two to
   four for a ToggleGroup; as a row of seven at 44 px it would not fit a phone. It stays a Select
   beside Model and Advisor, as Storyboard 16 already reasons.
10. **The sheet's title?** The Workspace's name, with "Workspace settings" and the folder under
    it, so the one thread of Storyboard 15 (the name) runs through the sheet's title as well.
11. **Is anything here monumental?** No: no data shape changes (Overrides were already per Stage
    and partial), no new dependency, and every choice is a two-way door.

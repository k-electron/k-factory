# 18. A return to a Stage types its Return Prompt

Amends ADR 0006: a Continue open types the Stage's Prompt, or its Return Prompt on a return.

Amended by ticket 744: no upgrade runs before migration 14 any more, since a database older than schema 15 is refused, and a new install writes Grill's Return Prompt with the default Stages.

Since #99, Continue carries an Idea's grilling Session across a detour. When a Prototype answers, the Idea goes back to Grill in the same conversation. But Grill typed its opening Prompt again, and that Prompt has no `{{issue}}`, so nothing pointed the grilling at the verdict `/prototype` had written to the Issue. Matt Pocock's `/ask-matt` bridges the prototype detour with `/handoff` "in both directions" and has you "reference it from the original idea thread". (#101)

## Decision

- A **Stage** has a **Return Prompt** as well as its **Prompt**.
- A Continue open types the Return Prompt when the conversation it carries on, running or resumed, has already had a Session opened or carried on at that Stage. Otherwise, and whenever the Return Prompt is empty, the Stage types its Prompt. Opening by hand follows the same rule.
- Only Grill has one by default. It starts with `/grill-with-docs`, because the Owner said every grill uses it, and asks Claude to read what's new on `{{issue}}` before carrying on.
- Settings shows it under the Session policy, and only while the Stage is Continue, since a Fresh Stage never comes back into the same conversation.
- The Issue stands in for `/handoff`'s file. Every detour already leaves its answer there: Prototype writes its verdict to it, Research links from it, Chart and Wayfind write the map there, and Spec writes the spec into it.

## Considered Options

- **A Prompt on each Route back to Grill.** Rejected: there are five such Routes with nearly the same text, and a Move by the picker or a drag with no Route would still get the opening Prompt.
- **A `{{from}}` placeholder naming the Stage the Idea left.** Rejected for now: the Issue is the same place whatever the detour, so the Prompt doesn't need it.
- **Typing nothing on a return.** Rejected: the grilling would carry on without knowing the answer had come back.

## Consequences

- Migration 14 adds the column. Stages are read with `SELECT *`, and the column is written only when a change gives it, so the upgrades that run before migration 14 still work.
- Coming back to Spec after Grill types `/to-spec` again, as before, since Spec has no Return Prompt.
- Reopening Grill by hand, with no detour between, also counts as a return, so it types the Return Prompt. That suits a grilling resumed after a break, when the Issue may have changed.
- An Idea whose Issue never opened fills `{{issue}}` with nothing, so the Return Prompt names no Issue. Every Idea's Issue opens when it is added (ADR 0011), so this only happens when that failed, and the board already says so.
- A Grill Stage the Owner renamed gets no default Return Prompt from migration 14.
- A Prompt the Owner left unsent in Claude Code's input is still there when the Return Prompt is typed after it, as with any Prompt typed into a running Session (ADR 0006).

# 45. The Reading view moves like a conversation, and shows only what the Transcript holds

The Owner reads a Session in the Reading view on a phone, often while Claude Code is still writing, and asked for it to move like a messaging thread: "And the transcript chat interface should feel like a true chat interface and it should auto update and scroll just like a chat interface would." It already opened at the latest turns, landed new ones and held the Owner's place (tickets 141 to 143), but following snapped, "at the end" meant 2 px, nothing said new turns had landed below, and Send left the Owner where they were (spec #232). The name stays **Reading view**: "chat" appears only inside the Owner's words. This records the calls a reader would find surprising.

## Decision

- **At the end means within about a line** (24 px, a named constant). A reader who stops a little short, or whom an iPhone bounces back a few pixels, is still followed.
- **Following glides, and never pulls the Owner down.** The scroll position is set at once and the conversation slides from where it was by transform at `open` (design language 1.6, rules 1 and 4); a glide in flight retargets, and a turn that grows makes one glide per frame. Under reduced motion it cross-fades (rule 8). Anywhere but the end, what the Owner reads stays put (3.8).
- **Send goes to the latest turn; new turns never do.** A Send that works takes the Owner there as Go to latest does, so their message lands in view. New turns arriving while the Owner reads back only light Go to latest's sign that something new is below.
- **No optimistic copy of the Owner's message.** The message shows when the Transcript records it. What Claude Code gets can differ from the field: a line half-typed in the terminal joins it (ADR 0035), and a `/command` is recorded in its own form. Send's busy state covers the wait (principle 21).
- **No "Claude Code is working" line.** No signal says so reliably: the hooks' nudge count rises on both `UserPromptSubmit` and `Stop`, and an interrupt fires no `Stop`, so a line could show work that has ended (principle 3). Reading the screen is ruled out (ADR 0020). To be decided again if a hook gives a reliable signal.
- **Decorative accents in the Reading view**, under the Owner's words of Dec 11: "Allow decorative colors, gradients, glows, motion etc. Make sure it visually plays nice with our theme and color scheme." The Owner's messages sit on the right in a bubble tinted with a soft gradient of `primary`; Go to latest carries an accent dot and glow when something new is below; new items rise as they fade in. All from Primer's tokens, in light and dark, with contrast checked. This is the Reading view's authority; ux principles 24 and 27 are left to the visual-flair spec.

## Considered Options

- **Native smooth scrolling for following** (grill 5). Its timing isn't the motion tokens', and iOS ignores it mid-momentum. Leaving the snap breaks principle 27.
- **Go to latest at the bottom centre, or as a bare arrow** (grill 8). The centre is further from a right thumb (principle 19); an icon alone isn't allowed for it (1.7), and its words name where it goes (4).
- **Drawing the Owner's message from the field at Send** (grill 12). It would claim something k-factory can't check.
- **A working line or typing dots** (grill 13). No reliable signal, as above; tool lines landing folded already show progress.
- **A filled accent bubble with white text, or bubbles for Claude too** (grill 17). A filled accent would compete with Send and links; a bubble for Claude would narrow code and tables on a phone.

## Consequences

- The Owner's message appears a moment after Send, when the Transcript has it, never before.
- Nothing shows that Claude Code is between turns, beyond new items landing.
- Go to latest's dot, glow and name are the only sign of new turns below (design language 3.2).

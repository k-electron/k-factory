# Retro: #204, situational feedback and page notices in the design language (PR #206)

**Went well**

- Writing 3.10 before the build made the Spec review of #205 sharp: it caught that Remove Stage's dialog closed before its request landed, and that Move down had lost its failure.

**Went badly**

- 3.10 named two kinds of feedback, and the build met a third straight away: Settings' Version card failing to read its own data, which is neither an action the Owner took nor a lasting page state.

**UX drift:** yes, a case the docs didn't cover. #205's PR adds it to 3.10: a failed read of one card's own data is a status Alert in that card, with what to do next.

**Change**

- When writing a feedback rule, list every place in the code that shows feedback today and place each one, before calling the rule done.

This retro is in #205's PR, the first one after the merge it covers.

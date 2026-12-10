# Retro: #127, Primer motion (PR #139)

**Went well**

- The e2e reads frames in flight, so a Sheet's slide, a Dialog's timing and a Move starting from the old Stage are checked, not assumed.

**Went badly**

- Reduced motion first stopped only the tokens' own transitions, so shadcn's built-in animations still ran; and the drag stamp missed a chip that unmounts mid-drop, so a click could fire after a drag.

**Change**

- Test reduced motion as the first frame of every animated part, not the tokens alone.

This retro is in #141's PR, the first one after the merges it covers.

# Retro: #187, checks for smooth motion, and reduced motion fades (PR #194)

**Went well**

- The motion recorder names each animation by its element and property, so "only transform and opacity" and "nothing shifts" became assertions every later UI ticket reuses (the Callout's tests in #205 did).
- A CI failure in the glide-stop test was fixed at its cause before merge: the test now counts the scrolls the page sends, fails 5 of 5 with the stop removed, and passed 25 of 25 as shipped.

**Went badly**

- The demo showed the reduced-motion variant, which the Owner doesn't use and asked not to see. Its first caption also got the "before" wrong (it said the sheet slid; it cut instantly) until the diff was checked.
- With motion on, the Stage picker looks the same before and after, so the ticket had nothing to show the Owner on its own.

**UX drift:** none in the product. The demo rule was missing: demos now record with motion on and never show reduced-motion variants.

**Change**

- Check a demo's captions against the before build's frames before publishing, and record with motion on.

This retro is in #205's PR, the first one after the merge it covers.

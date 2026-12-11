# Retro: ticket #171, Host unreachable (PR #214)

**Went well**

- One shared `PageNotice` now carries Host, Limited and Waiting, so the three notices rank and look alike instead of each building its own band.
- A silencing proxy (`e2e/network.ts`) lets e2e drop the stream without killing the server, so "lost" is tested the way a phone on a bad network meets it.

**Went badly**

- The first version only noticed a failed read. A stream that stays open but goes silent read as fine; the review found it, and the server now sends a heartbeat after 5 s of silence (15 s of none reads as lost).
- The notice had a shadow and a 32 px Retry. Both broke the design language, and both were caught in review rather than by a check.

**UX drift:** none left; ADR 0040 records the notice's place, words and timing.

**Change**

- Any notice about a connection needs a test for the silent case, not only the failed one.
- Target size and "no shadows on flat bands" are worth a lint-style test, so review stops being the only check.

This retro is in the first PR after the merge it covers.

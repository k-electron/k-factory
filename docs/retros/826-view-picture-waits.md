# Retro: the View picture waits for the Chat view's messages (ticket 826)

## What happened

On PR 825's CI the docs picture of the View switch found 3 animations running after the page
had come to rest. With every CPU kept busy it failed about 1 in 20 locally: the Chat view's
first three messages began their fade in just after `atRest` saw a quiet frame.

## Change

The scene waited only for the Waiting notice, which shows before the transcript's messages
arrive. Three other scenes that open the Chat view (your-turn, answer-in-tui, compose) had the
same short wait. Every scene that opens the Chat view now waits for it to have read its turns
(`chatRead`: not `aria-busy`). Under the same load, 48 of 48 runs of those four passed, and
every docs picture still matches.

## Notes

- The app is right: each message fades in once, on arrival. Only the scene's wait was short.

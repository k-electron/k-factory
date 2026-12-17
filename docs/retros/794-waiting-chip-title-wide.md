# Retro: a Waiting chip's title broke after every letter on a wide screen (#794)

Small fix, direct route.

## What happened

Taking the desktop guide pictures for #792 showed the seed's Waiting chip at Grill one letter
per line. On a wide screen a stop's column is narrow, and the chip shared its row with its
Answer Button: the Button kept its width and the chip took all the shrinking.

## Fix

The row wraps: the chip keeps at least 8rem for its title, and the Answer goes under it where
the stop is too narrow for both. On a phone the row is wide enough, so nothing changes there.

## What went well

- A picture of every screen on the desktop found in a minute what no spec asserted.

## What to keep in mind

- `min-w-0 flex-1` beside a `shrink-0` sibling lets the text column fall to nothing. Give it a
  basis and let the row wrap.
- Desktop is secondary but still shipped: the desktop guide pictures now show each guide screen
  there, so this kind of squeeze shows up when they are made again.

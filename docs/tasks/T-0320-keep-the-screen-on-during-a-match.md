---
id: T-0320
title: Keep the screen on while a match plays
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/ui/wake-lock.ts
  - apps/web/src/lib/ui/wake-lock.test.ts
  - apps/web/src/routes/match/MatchView.svelte
  - apps/web/src/routes/match/MatchView.svelte.test.ts
dependencies: []
max_changed_lines: 200
status: ready
---

## Goal

A child watching a live match doesn't touch the screen for a while, and the
phone dims and locks before full time. A native game keeps the screen on
while it plays. Ask the browser to do the same during a match only.

## Context

- The Screen Wake Lock API: `navigator.wakeLock.request('screen')` returns
  a sentinel. The browser drops the lock when the page is hidden, so it
  has to be asked for again on `visibilitychange` when the page is visible.
  Chrome on Android supports it, and so does Safari 16.4 and later.
- `apps/web/static/_headers`: the `Permissions-Policy` header doesn't name
  `screen-wake-lock`, so the default (this origin only) applies. Don't
  change the header.
- The caller: `apps/web/src/routes/match/MatchView.svelte`, the
  `{:else if match !== undefined && sound !== undefined}` branch that shows
  `MatchStage`, and `fullTime`, which ends the match.

## Acceptance criteria

- `wake-lock.ts` exports `holdScreenOn()`, which returns a `release`
  function. It asks for the lock, asks again when the page becomes visible
  while still held, and `release` lets it go and stops listening.
- It does nothing when `navigator.wakeLock` is missing, and never throws
  when the request is refused (low battery, the page hidden).
- `MatchView` holds the screen from kick-off and releases it at full time,
  when the player leaves the match screen, and when the component is
  destroyed.

## Edge cases

- The request is refused: the match plays on with no message.
- The page goes to the background and comes back mid-match: the lock is
  asked for again.
- `release` is called twice: no error.
- Full time comes after the player has left the page: nothing is held.

## Tests

- unit: `wake-lock.test.ts`: with a fake `navigator.wakeLock` and a fake
  `document.visibilityState`: request on hold, request again on becoming
  visible, release, a refused request, no API, and a double release.
- component: `MatchView.svelte.test.ts`: the lock is held while a match
  plays and released at full time and on unmount.

## Out of scope

- The training sessions and the packs screen.
- Any message about the screen staying on.
- Vibration (T-0318).

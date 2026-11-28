---
id: T-0219
title: Finish the sound player for real browsers
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/sound.svelte.ts
  - apps/web/src/lib/sound/sound.svelte.test.ts
  - apps/web/src/lib/sound/player.ts
  - apps/web/src/lib/sound/player.test.ts
dependencies:
  - T-0217
max_changed_lines: 300
status: ready
---

## Goal

T-0217 built the sound player against a fake audio context and stayed
under the size limit by leaving gaps. Its review raised one should_fix and
two suggestions. This task closes them and adds the one player instance the
site's screens will import (ADR 0015 Consequences: "one sound module that
every screen with sound uses").

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D2.
- Review of T-0217 (pull request #366): F1 no test that `stopMusic()` stops
  a playing tune; F2 no test of a context that throws, or of Music off when
  the page is shown again; F3 no `resume()`, so Safari may leave a new
  context suspended.
- `createSound(deps)` in `sound.svelte.ts` and `createSoundSettings` in
  `settings.svelte.ts`.

## Acceptance criteria

- `player.ts` makes the site's one player: real `AudioContext` (or
  `webkitAudioContext`), the browser storage, and `window` and `document`
  events. It is created lazily, so prerendering and tests without a browser
  never touch `window`.
- The player calls `resume()` on its context at the first input and again
  when the page is shown, when the context is suspended.
- A context factory that throws is treated as no Web Audio: every call does
  nothing and nothing throws.
- Tests cover: `stopMusic()` stopping a playing tune; a `keydown` alone
  unlocking sound; Music off staying off after the page is shown again;
  turning Music back on resuming the tune; a throwing factory; `resume()`
  called on a suspended context.

## Edge cases

- `resume()` rejecting: no error reaches the screen.
- The player imported twice: one instance.

## Tests

- unit: `sound.svelte.test.ts`: the gaps listed above.
- unit: `player.test.ts`: lazy creation, one instance, the webkit fallback.

## Out of scope

- The mute button (T-0218), any screen, licensed files.

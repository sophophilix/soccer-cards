---
id: T-0247
title: Play the published sound files, with the tones as fallback
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/**
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 D6 and Amendment 1: the sound module plays the published MP3s from
`/api/v1/sounds.json` in place of the tones the browser makes, and falls back
to the tones when a file can't load.

Start after T-0233 is merged, so the files exist.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D2, D6 and Amendment 1.
- `apps/web/src/lib/sound/sound.svelte.ts`, `player.ts` and `tones.ts`.
- `data/api/v1/sounds.json` (T-0233), served at `/api/v1/` by `apps/web/vite.config.ts`.

## Acceptance criteria

- Nothing is fetched before the first `pointerdown` or `keydown`. After it, the
  module fetches `/api/v1/sounds.json` once, from the site's own origin, then each
  listed file, and decodes it with the audio context.
- `play('whistle')`, `play('goal')` and `play('kick')` play the files with the roles
  `whistle`, `goal-roar` and `kick`. `right` and `wrong` stay tones.
- `startMusic('match')` and `startMusic('calm')` both loop the `music-match` file.
  `calm` plays at a lower level.
- A role whose file fails to fetch or decode uses its tone, and the failure is
  not shown to the child.
- Muting, the Music and Sounds switches and the hidden page work as before.
- A file is fetched and decoded once per page load, not once per play.

## Edge cases

- `sounds.json` fails, is not JSON, or doesn't match the expected shape: tones only.
- A `uri` outside `sounds/` is ignored and never fetched.
- A play call arrives while files are still loading: the tone plays.
- No Web Audio (`createContext` returns nothing): silent, as now.

## Tests

- unit: `sound.svelte.test.ts`: no fetch before input; one fetch after; the file
  used once decoded; the tone on each failure; `calm` quieter than `match`;
  mute and hidden still stop the file.
- unit: `player.test.ts`: the fetch goes to a relative `/api/v1/` path.

## Out of scope

- Fades and ducking (T-0248). Moving the player to the layout (T-0249). Credits (T-0251).

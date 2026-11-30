---
id: T-0250
title: Loop the crowd under the card match and penalties
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/sound/**
  - apps/web/src/routes/match/MatchStage.svelte
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
  - apps/web/src/routes/match/Penalties.svelte
  - apps/web/src/routes/match/Penalties.svelte.test.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

ADR 0015 Amendment 1, D3: the card match and the penalties sound like a stadium,
with the crowd loop under them that swells with a goal.

Start after T-0249 is merged.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1, D3 and D3a.
- `apps/web/src/routes/match/MatchStage.svelte` and `Penalties.svelte`: their
  existing `play` and `startMusic` calls.

## Acceptance criteria

- The module gains `startCrowd()` and `stopCrowd()`, which loop the `crowd` file
  under the Sounds switch, fading in over 1.5 s and out over 1 s.
- The card match starts the crowd at kick-off and stops it after full time.
- A goal raises the crowd for about 2 s, together with the goal cheer.
- The penalties keep the crowd, quieter, while the music is faded out. The music
  fades back in after the shoot-out.
- With no crowd file, the match is as it is now.

## Edge cases

- Sounds switched off mid-match: the crowd fades out, and the music stays.
- Leaving the match mid-game: the crowd stops.
- Two goals close together: one swell, extended.

## Tests

- unit: `sound.svelte.test.ts`: the crowd's start, stop, swell and switch-off ramps.
- component: `MatchStage.svelte.test.ts` and `Penalties.svelte.test.ts`: crowd
  started and stopped at the right moments, and music back after penalties.

## Out of scope

- The live match (it gets sounds when its screen, T-0240, is built).

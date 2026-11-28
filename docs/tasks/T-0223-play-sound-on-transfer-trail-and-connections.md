---
id: T-0223
title: Play sound on Transfer Trail and Connections
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/transfer-trail/TrailView.svelte
  - apps/web/src/routes/games/transfer-trail/TrailView.svelte.test.ts
  - apps/web/src/routes/games/connections/ConnectionsView.svelte
  - apps/web/src/routes/games/connections/ConnectionsView.svelte.test.ts
  - apps/web/tests/a11y/games.spec.ts
dependencies:
  - T-0222
max_changed_lines: 400
status: ready
---

## Goal

The second half of sound on the games (ADR 0015 D3), after T-0222 added
the calm tune and sound on Guess the Club and Pairs.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D1 to D3.
- `apps/web/src/routes/games/guess-the-club/GuessView.svelte` after T-0222:
  the pattern to follow.
- `apps/web/tests/a11y/games.spec.ts`: the per-game axe scans (T-0197).

## Acceptance criteria

- Transfer Trail and Connections each show the mute button in their heading
  row, call `listen()` once on mount, and play the `calm` tune while a
  round is on. The music stops when the round ends and when the child
  leaves.
- Transfer Trail plays `right` when a trail is checked right and `wrong`
  when it is checked wrong.
- Connections plays `right` for a right answer and `wrong` for a wrong one.
- Flipping Music or Sounds never replays a sound or restarts the music
  after the round ends.
- The axe scan of each of the four games runs with the switches panel
  open, and the panel stays on screen at 360 px.

## Edge cases

- A new round straight after one ends: one tune, not two.
- No Web Audio: the games work as before.

## Tests

- component: `TrailView.svelte.test.ts` and `ConnectionsView.svelte.test.ts`
  with a fake sound player: music on and off, the right and wrong sounds.
- a11y: `games.spec.ts`: each game with the switches open, at 360 px.

## Out of scope

- Commentary lines, licensed files, the live match.

---
id: T-0306
title: Pass the cards' ratings to the match so training counts
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/match/MatchView.svelte
  - apps/web/src/routes/match/MatchView.svelte.test.ts
  - apps/web/src/lib/match/play-match.ts
  - apps/web/src/lib/match/play-match.test.ts
  - apps/web/src/lib/match/play-match.property.test.ts
  - apps/web/src/lib/match/match-fixtures.ts
  - apps/web/src/routes/match/MatchStage.svelte.test.ts
dependencies:
  - T-0296
max_changed_lines: 200
status: ready
---

## Goal

T-0296 taught `startMatch` to play the child's trained cards with their
bonus, but `MatchView.svelte` doesn't pass the ratings in, so a real match
still plays untrained. This task passes them, and makes the argument
required so a caller can't forget it (T-0296 review F1 and F2).

## Context

- `MatchView.svelte` calls `loadCardSet` in `fetchCards` and keeps
  `cardSet` and `faces`. `loadCardSet` also returns `ratings` since T-0296.
- `kickOff` calls `startMatch(player, data.cardSet, plan, random)`.

## Acceptance criteria

- `fetchCards` keeps `result.ratings` beside the card set, and `kickOff`
  passes it to `startMatch`.
- The `ratings` argument of `startMatch` is required. Every test and
  fixture passes one, an empty map where training doesn't matter.
- A child whose team has a trained card plays with that card's bonus in
  the real match view.

Amended 2026-12-10: `MatchStage.svelte.test.ts` also calls `startMatch`.
A repository search found no other caller.

## Edge cases

- Cards still loading: kick-off is refused as today.
- No training saved: the match is the same as before for the same seed.

## Tests

- component: with a trained card in the team, the match view starts a
  match whose home strength is higher than without the training (use a
  fixed seed and the existing match fixtures).
- unit: existing `startMatch` tests pass an explicit ratings map.

## Out of scope

- The live match (`packages/game/src/live`).

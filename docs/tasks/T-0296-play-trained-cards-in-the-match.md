---
id: T-0296
title: Play the child's trained cards with their bonus in a match
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/data/card-from-summary.ts
  - apps/web/src/lib/data/card-from-summary.test.ts
  - apps/web/src/lib/data/load-card-set.ts
  - apps/web/src/lib/data/load-card-set.test.ts
  - apps/web/src/lib/match/play-match.ts
  - apps/web/src/lib/match/play-match.test.ts
  - apps/web/src/lib/match/match-fixtures.ts
dependencies:
  - T-0293
  - T-0295
max_changed_lines: 400
status: ready
---

## Goal

"Matches use the rating plus its bonus, so a trained team plays better"
(ADR 0010 Amendment 1, D3). This task gives the child's side in the card
match its trained stats. The computer's side never has any bonus.

## Context

- `load-card-set.ts` reads each summary's `outfieldRatings` or
  `goalkeeperRatings`, then drops them. Keep them, by card id, beside the
  card set.
- `play-match.ts` builds both sides from one card set. The home side's
  cards get `withRatingBonus` (T-0293) with `ratingBonus` (T-0295).
- The prototype does the same in `matchStats`.

## Acceptance criteria

- The child's side uses each card's ratings plus bonus. A card with no
  training plays as today.
- The computer's side uses the published stats, even when it picks a card
  the child has trained.
- The match result for a child with no training is the same as before, for
  the same random seed.

## Edge cases

- A card with no ratings in its summary: plays with its published stats.
- The same card on both sides: only the child's copy has the bonus.

## Tests

- unit: a trained card on the child's side raises that line's strength.
- unit: the computer's copy of the same card doesn't.
- unit: no training gives the same result as before for a fixed seed.

## Out of scope

- The live match (`packages/game/src/live`). It gets its own brief if it
  uses card stats.
- Showing the bonus on the card (T-0297).

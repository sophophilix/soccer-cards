---
id: T-0293
title: Compute a card's play stats from its six ratings
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/play-stats.ts
  - packages/game/src/play-stats.test.ts
  - packages/game/src/play-stats.property.test.ts
  - packages/game/src/index.ts
  - apps/web/src/lib/data/play-stats-contract.test.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

A trained card plays with its ratings plus their bonus (ADR 0010
Amendment 1, D3). The site only has the published attack, defence and
control. This task adds the project's formula for those three play stats
to `packages/game`, so a card's stats can be worked out again from bonused
ratings.

## Context

- The formula is in `data/pipeline/src/soccer_cards_data/ratings.py`:
  `OUTFIELD_STAT_WEIGHTS`, `GOALKEEPER_STAT_WEIGHTS`, `_weighted` (round
  half up, whole numbers, no float) and `_clamp` (1 to 99). Copy the
  weights and the rounding exactly.
- Rating names and their order are in `apps/web/src/lib/cards/card-back.ts`
  (`OUTFIELD`, `GOALKEEPER`), the same as the player schema's
  `outfieldRatings` and `goalkeeperRatings`.
- `Card` in `packages/game/src/cards.ts` holds `attack`, `defence` and
  `control`. Don't change its shape.

## Acceptance criteria

- `playStatsFromRatings(ratings)` takes outfield or goalkeeper ratings, as a
  union with a `kind`, and returns `{ attack, defence, control }`.
- `withRatingBonus(card, ratings, bonus)` returns a copy of the card whose
  three play stats are worked out from each rating plus its bonus. A rating
  with no bonus counts as is. `overall`, `tier` and `id` don't change.
- The weights carry a comment naming the Python constants they copy.
- Everything new is exported from `index.ts`.

## Edge cases

- A rating plus bonus above 99: the formula's clamp keeps every stat at 99
  or below.
- A bonus for a rating the card's kind doesn't have is ignored.
- An empty bonus gives back the same three stats the formula gives without
  one.

## Tests

- unit: worked examples for one outfield card and one goalkeeper, checked
  by hand against the Python weights.
- unit, in `apps/web/src/lib/data/play-stats-contract.test.ts`: every
  summary in `data/api/v1/players.json` gives back its published
  `playStats` attack, defence and control. This is the contract with the
  pipeline. Read the committed file from disk, not over the network. It lives in the
  web app because `packages/game` imports nothing above itself (ADR 0001
  D1, D4), and that includes reading `data/` through `import.meta.glob`.
- unit, in the same file: the rating names in `RATING_NAMES` (T-0294) are
  exactly the schema's outfield and goalkeeper rating keys.
- property: adding bonus never lowers a play stat, and every stat stays in
  1 to 99.

## Out of scope

- `overall`: training doesn't change it.
- Any use in the match or the web app (T-0296).

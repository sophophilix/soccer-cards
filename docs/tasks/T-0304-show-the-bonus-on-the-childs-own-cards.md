---
id: T-0304
title: Show the training bonus on the child's own cards
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/collection/owned-cards.ts
  - apps/web/src/lib/collection/owned-cards.test.ts
  - apps/web/src/lib/collection/CollectionView.svelte
  - apps/web/src/lib/collection/CollectionView.svelte.test.ts
  - apps/web/src/lib/cards/card-back.ts
  - apps/web/src/lib/cards/card-back.test.ts
dependencies:
  - T-0297
max_changed_lines: 200
status: ready
---

## Goal

T-0297 taught the card's back to show a bonus beside each rating, but
nothing passes the child's bonus in yet. This task passes it for the
child's own cards in the collection, so a trained card shows "72 +3".

## Context

- `owned-cards.ts` builds each owned card's front and back with `backFor`
  in `card-back.ts`. `CardBackProps` has an optional `bonus` since T-0297.
- `ratingBonus(state, cardId)` from `@soccer-cards/game` (T-0295) gives a
  card's bonus by rating name.
- `routes/packs/card-props.ts` also calls `backFor`. A card in a pack
  reveal shows no bonus (T-0297), so leave that call as it is.

## Acceptance criteria

- A card in the collection that the child has trained shows its bonus on
  the back.
- A card the child hasn't trained shows no `+`.
- The pack reveal and the trade offer still show no bonus.
- The bonus comes from the same player state the collection already reads,
  so a round of training shows on the card the next time it opens.

## Edge cases

- A goalkeeper's bonus names goalkeeper ratings and shows on those rows.
- A saved bonus for a card no longer owned: not shown (it isn't in the
  collection).

## Tests

- unit: an owned card with training gets a back with that bonus.
- unit: an untrained card's back has no bonus.
- component: the collection's card detail shows `+2` for a trained rating.

## Out of scope

- The card's front, and any screen outside the collection.

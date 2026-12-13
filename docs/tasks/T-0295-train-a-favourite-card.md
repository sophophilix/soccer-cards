---
id: T-0295
title: Train a favourite card with a session's points
component: game
kind: feature
agent: web-implementer
paths:
  - packages/game/src/training.ts
  - packages/game/src/training.test.ts
  - packages/game/src/training.property.test.ts
  - packages/game/src/economy.ts
  - packages/game/src/economy.test.ts
  - packages/game/src/index.ts
dependencies:
  - T-0294
max_changed_lines: 400
status: ready
---

## Goal

This task adds the rules of the training ground (ADR 0010 Amendment 1, D3
and D8): which ratings each session trains, how a round's points fill a
card's bar, raise its level and add bonus, and the coins they pay.

## Context

- The prototype's `TR_SESSIONS`, `trFinish` and `trBonuses` are the rules
  the tech lead signed off. Read them in
  `prototype/soccer-cards-prototype.html`.
- 10 points fill the bar and raise one level. Each rating the session
  trains then gains 1 bonus, up to 5. One coin per 15 points, the rest
  carried to the next round (ADR 0010 D1).
- Coins come only from `economy.ts` (ADR 0010 D1).

## Acceptance criteria

- `TRAINING_SESSIONS` lists shooting, goalkeeping, juggling and dribbling
  with the ratings each trains, as in Amendment 1's table:

  | Session     | Outfield           | Goalkeeper          |
  | ----------- | ------------------ | ------------------- |
  | Shooting    | shooting           | kicking             |
  | Goalkeeping | defending          | diving, reflexes    |
  | Dribbling   | pace, dribbling    | handling            |
  | Juggling    | passing            | positioning         |

- Use `TRAINING_POINTS_PER_LEVEL`, `TRAINING_POINTS_PER_COIN` and
  `MAX_RATING_BONUS` from `economy.ts`, which T-0294 added. Change them
  only if a rule here needs it.
- `trainCard(state, { card, sessionId, points })` returns the new state and
  what happened. `card` is the game's `Card`, so the rules know its id and
  whether it is a goalkeeper (`position === 'GK'`). The result says the
  coins paid, whether the card went up a level, and whether every rating
  the session trains was already at +5.
- It refuses a card the player doesn't own, a card that isn't a favourite,
  an unknown session, and points that aren't a whole number from 0 to 10.
- `ratingBonus(state, cardId)` returns the card's bonus by rating name,
  empty for an untrained card.

Amended 2026-12-10: the player state holds only card ids, so `trainCard`
takes the `Card` to know its position. Also amended: a full bar starts
again from empty (ADR 0010 Amendment 1 D3); the brief first said it kept
the rest.

## Edge cases

- Points that fill the bar: the card goes up a level and the bar starts
  again from empty, as ADR 0010 Amendment 1 D3 and the prototype's
  `trFinish` say. A round gives 10 at most, so one level at most. The
  points still count towards coins.
- A card already at +5 on every rating the session trains: still fills the
  bar, raises the level and pays coins. Nothing goes above +5.
- 0 points: the state comes back equal, with 0 coins and no level.
- A goalkeeper card trains the goalkeeper ratings only.

## Tests

- unit: each row of the session table, for an outfield and a goalkeeper
  card.
- unit: each refusal.
- property: coins paid plus the carried points always equal the points
  played divided by 15, over any sequence of rounds. A bonus never goes
  above 5 and never falls.

## Out of scope

- Any screen or session game (T-0298 onwards).
- Using the bonus in a match (T-0296).

---
id: T-0297
title: Show the training bonus beside each rating on the card's back
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/cards/card-back.ts
  - apps/web/src/lib/cards/card-back.test.ts
  - apps/web/src/lib/cards/CardBack.svelte
  - apps/web/src/lib/cards/CardBack.svelte.test.ts
  - apps/web/src/lib/cards/BigCard.svelte
  - apps/web/src/lib/cards/FlipCard.svelte
  - apps/web/src/routes/cards/+page.svelte
dependencies:
  - T-0295
max_changed_lines: 300
status: ready
---

## Goal

The children asked to see the numbers on the card go up as it trains. The
tech lead chose "Bonus beside rating" (ADR 0010 Amendment 1, D3). This task
shows a trained card's bonus, in green, after each rating on its back.

## Context

- The prototype draws it in `cardHTML` with `withBack`: `72 +3`, the `+3`
  in an `em.bonus`, and the bar's width is the rating plus its bonus.
- `CardBackProps.ratings` holds the six ratings. Add an optional bonus by
  rating name, from `ratingBonus` (T-0295).
- Only the child's own cards show a bonus. A card in a pack reveal or a
  trade offer shows none, as in the prototype.

## Acceptance criteria

- A rating with a bonus shows `72 +3`. The `+3` is green and passes
  contrast in light and dark themes (WCAG AA for its size).
- The printed rating, 72, never changes (rule 8).
- The rating's bar is as wide as the rating plus its bonus, capped at
  100%.
- A screen reader hears "Shooting 72, plus 3 from training".
- The front of the card doesn't change.

## Edge cases

- No bonus: the back looks exactly as before.
- Rating 98 with +5: the bar stops at 100%.

## Tests

- component: a back with a bonus shows `+3` with its accessible name.
- component: a back with no bonus has no `+`.
- unit: the bar width for 98 plus 5.

## Out of scope

- The bonus on the front's ATT, DEF and CTRL boxes. The prototype doesn't
  show it there.

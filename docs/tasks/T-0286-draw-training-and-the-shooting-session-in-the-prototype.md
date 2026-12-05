---
id: T-0286
title: Draw the training ground with the shooting session in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0010 Amendment 1 lets a child train a favourite card. Training fills
a bar, and at 100% the card's trained ratings gain a bonus shown beside
them. This task adds the training ground to the prototype with its first
session, shooting by swipe, so the tech lead and the children can try it.

## Context

- `docs/decisions/0010-shop-training-and-card-levels.md`: D3 and D8 as
  amended by Amendment 1, and D1 for coins.
- `prototype/soccer-cards-prototype.html` is the approved look. The Games
  view lists games with `.gamebtn` buttons. Cards already have favourites.
  Reuse the tokens, buttons, card look and the penalties goal drawing.
- The prototype is one HTML file with no build step and no package.
- T-0287 adds goalkeeping and juggling, and T-0288 adds dribbling, to the
  same screen. Leave a session list they can add to.

## Acceptance criteria

- The Games list gains "Training": "Train a favourite card. Its numbers
  go up."
- Training lists the child's favourite cards. With none, it says "Make a
  card a favourite to train it" and links to Cards.
- Picking a card shows its training bar as a percentage, its level and
  the session list, with Shooting first.
- Shooting: a goal and a keeper. The child swipes from the ball towards
  the goal. The swipe's direction aims and its speed sets the power. The
  keeper moves by simple rules. A goal scores 1 point. Five shots make a
  round.
- Keyboard: left and right aim, holding Space fills a power bar, and
  releasing Space shoots.
- After a round, the points fill the bar (10 points make 100%) and pay
  coins (1 per 15 points, ADR 0010 D1). At 100% the screen says the card
  went up a level, and Shooting (Kicking for a goalkeeper) gains +1, up
  to +5.
- Wherever the prototype shows a card's ratings, a rating with a bonus
  shows it beside the number in green, such as "72 +3". The printed
  number never changes.
- The prototype's card match uses rating plus bonus.
- Training state lives in the prototype's saved state, so it survives a
  reload.
- The result says the score and offers "Another go". It never says
  "you lose". There is no timer and nothing resets by date.
- With `prefers-reduced-motion: reduce`, the ball and keeper move more
  slowly and nothing flashes.

## Edge cases

- A favourite removed while its training screen is open: go back to the
  list.
- A rating already at +5: the round still fills the bar and pays coins,
  and the result says the card is fully trained at shooting.
- A tiny swipe or a tap: counts as a soft shot straight ahead, not an
  error.
- Window resized mid-round: the goal scales and stays in view.

## Tests

- manual: train a card to 100% by touch in the browser's phone view and
  by keyboard. Check the bonus on the card and in the card match. Report
  both in the hand-back.
- The prototype has no automated tests.

## Out of scope

- Goalkeeping, juggling and dribbling (T-0287, T-0288).
- The product code (`packages/`, `apps/`), sound and the economy module.

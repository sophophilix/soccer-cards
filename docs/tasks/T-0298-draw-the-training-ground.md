---
id: T-0298
title: Draw the training ground's list and card screens
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/**
dependencies:
  - T-0295
max_changed_lines: 400
status: ready
---

## Goal

This task builds the training ground around the sessions: the list of
favourites to train and a card's training screen. The round's result and
the save are T-0305. The sessions come in T-0299 to T-0302, one each. The Games menu links here
from T-0299, so the page isn't reachable until a session exists.

## Context

- The prototype's `trList`, `trCard` and `trFinish` draw the three screens.
  Copy their words.
- The prototype is the approved look (`CLAUDE.md`). Reuse the site's card
  slot and button styles; see `routes/games/pairs` for a game with screens.
- A session is a component that plays one round and reports its points
  (0 to 10). Define that interface here, with the session's name, blurb
  and component, so each later task adds one entry.

## Acceptance criteria

- `/games/training` lists the child's favourite cards, best overall first.
  With none it says "Make a card a favourite to train it." and links to
  Cards.
- A card's screen shows its level, each session's trained ratings with any
  bonus, the training bar (a `progressbar` from 0 to 100) and one button
  per session.
- A session button starts that session, and its reported points go to one
  handler that T-0305 fills in. Until then the screen returns to the card.
- Focus moves to each screen's heading.

Amended 2026-12-10: the result screen and the save moved to T-0305, to
keep each task under 400 lines.

## Edge cases

- The card stops being a favourite in another tab: the list drops it, and
  its screen returns to the list.

## Tests

- component: the empty list, a list of two, and the order.
- component: a card's screen with its level, a bonus, the bar and a
  session button, using a test-only fake session.

## Out of scope

- The result screen and saving (T-0305).
- The sessions and the Games menu entry (T-0299 to T-0302).

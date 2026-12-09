---
id: T-0298
title: Draw the training ground's screens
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
favourites to train, a card's training screen and the round's result. The
sessions come in T-0299 to T-0302, one each. The Games menu links here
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
- When a session reports its points, `trainCard` (T-0295) is called once,
  the state is saved, and the result shows the points, the bar, the new
  bonus if the card went up a level, and the coins earned. It never says
  "you lose".
- "Another go" plays the same session again. "Back to <name>" returns to
  the card's screen.
- Focus moves to each screen's heading. The result is announced in a live
  region, with "1 point", not "1 points".

## Edge cases

- The card stops being a favourite in another tab: the list drops it, and
  its screen returns to the list.
- A session reports a number outside 0 to 10: nothing is saved, and the
  screen returns to the card.
- Leaving mid-round: nothing is saved and nothing is lost.

## Tests

- component: the empty list, a list of two, and the order.
- component: a result after a fake session reports 7 points, with the bar
  and coins.
- component: a level-up result names the new bonus.

## Out of scope

- The sessions and the Games menu entry (T-0299 to T-0302).

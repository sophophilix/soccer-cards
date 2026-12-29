---
id: T-0351
title: Draw the Shop, Cards, Play, Me and Guide tabs in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
  - docs/design/brand-kit.md
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0010 D7 replaces today's tab bar with **Shop**, **Cards**, **Play**,
**Me** and **Guide**. The prototype is the approved look, so the new tabs
are drawn there first. The tech lead approves the drawing before any
screen on the site is built (ADR 0010 D7, ADR 0009 D6).

The main device is a Pixel 10 in Android Chrome, so the tab bar must feel
native on a phone.

## Context

- `prototype/soccer-cards-prototype.html`, around line 573: the
  `nav.tabs` holds Packs, Match, Games, Cards and Guide, with the sliding
  `#tabpill`. The views are `#view-packs`, `#view-battle`, `#view-games`
  (with `#games-menu` and its `#pick-train` Training button), `#view-cards`
  and `#view-guide`. Routing is the `data-go` handler.
- ADR 0010 D7: Play holds the match, the memory games, the training ground
  and, later, tournaments. Me holds the character and the trophy cabinet.
- ADR 0010 D2: the Shop sells packs and jumbos now, and team packs,
  special editions and clothes later.
- `docs/design/brand-kit.md`: the tab and pill rows, the colour tokens and
  the motion table (the pill slide, and the T-0317 view slide).
- The feature list's P10 (an animal mascot that gives tips) is not
  decided. Don't draw it.

## Acceptance criteria

- The tab bar reads Shop, Cards, Play, Me and Guide, in that order. The
  sliding pill and the view slide work as they do today.
- **Shop** is today's Packs view: the pack and the jumbo, with the same
  buttons and odds text. Below them, one muted "More packs coming"
  shelf row hints at team packs, without any club name.
- **Play** opens a menu of large buttons in the `gamebtn` style: Match,
  Training and the four games (Pairs, Transfer Trail, Connections, Guess
  the Club). Each opens the screen it opens today. Back returns to the
  Play menu. Training is no longer in a Games menu.
- **Me** shows a placeholder: a drawn silhouette of a player in the
  child's kit colours, the line "Your player is coming soon", and an empty
  trophy cabinet of three shelves. No name field, and nothing a child
  types.
- **Cards** and **Guide** are unchanged, apart from Guide text that names
  the old tabs, which now names the new ones.
- On a phone (360px to 430px wide) the tab bar sits at the bottom of the
  screen inside the safe area, with each tab at least 48px tall, an icon
  above a short label, and the active tab marked by more than colour.
  From 768px wide it may stay at the top, as today.
- `brand-kit.md` describes the five tabs, the bottom bar's size and safe
  area, and the tab icons.

## Edge cases

- 320px wide and 200% text zoom: the labels must not overlap. They may
  shrink or drop to the icon with the label kept as the accessible name.
- Both themes, and reduced motion (no pill slide, no view slide).
- Keyboard: arrow keys move between tabs, as today, and focus is visible.
- A deep link or reload into a game opens it under Play, with Play active.
- A child mid-match who taps another tab: the match stops as it does today
  when the view changes.

## Tests

The prototype has no test suite. The lead opens the prototype at 360px and
1024px in both themes, checks each acceptance criterion by eye and with the
keyboard, and sends screenshots to the tech lead for approval.

## Out of scope

- Anything under `apps/` (the site scaffold is two later tasks).
- The shop's odds display (ADR 0010 D2), team packs, the character and the
  trophies themselves.
- The animal mascot and nickname (feature list P10, not decided).

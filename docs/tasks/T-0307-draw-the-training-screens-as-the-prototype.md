---
id: T-0307
title: Draw the training screens as the prototype does
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/routes/games/training/**
  - apps/web/src/routes/games/GamesMenu.svelte
  - apps/web/src/lib/ui/controls.css
dependencies:
  - T-0305
max_changed_lines: 200
status: ready
---

## Goal

To fit T-0298 under 400 lines, its card screen dropped two things the
signed-off prototype has. This task puts them back before the training
ground opens to children in T-0299.

## Context

- ADR 0010 Amendment 1 D3: "The bonus shows beside the rating, in green".
  T-0298 shows each session's trained ratings as plain text, such as
  "Pace 80 +1 · Dribbling 75".
- The prototype's `trCard` draws each session as a `gamebtn`: a card-like
  button with the session's name in bold and its blurb under it.
  `.gamebtn` is a scoped style in `GamesMenu.svelte` today.
- T-0297 drew the bonus on the card's back in green (`--bonus`). Use the
  same colour.

## Acceptance criteria

- On a card's training screen, a rating's bonus shows in green beside the
  rating, as on the card's back, with the same accessible text
  ("Shooting 70, plus 2 from training").
- Each session button looks like a Games menu button: name in bold, blurb
  under it.
- `.gamebtn` moves to `lib/ui/controls.css` and both screens use it. The
  Games menu looks exactly as before.
- From the T-0305 review: the result's live region is emptied when the
  child leaves the result, so the same result is announced again next
  time, and a session that reports its points twice trains the card once.

## Edge cases

- No bonus: no green and no `+`.
- Dark theme: the green passes WCAG AA on its background.

## Tests

- component: the card screen shows `+2` with its accessible text.
- component: a session button has its name and blurb.
- component: leaving the result clears its announcement.
- component: a session reporting twice saves 7 points, not 14.

Amended 2026-12-10: the lead passed the two T-0305 review suggestions to
this task without a brief change. Its reviewer flagged that (rule 4), and
this records them here.

## Out of scope

- Anything else on the screens.

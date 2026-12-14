---
id: T-0327
title: Draw the Ball Mastery name and app icon in the prototype
component: docs
kind: docs
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
  - docs/design/brand-kit.md
dependencies: []
max_changed_lines: 200
status: ready
---

## Goal

Kids testing the game said the name and the installed icon weren't cool.
The tech lead picked a new name players will see, **Ball Mastery**, and a
new icon direction, "ball in motion" (2026-12-14). The prototype is the
approved look, so the new name and icon are drawn there first. The tech
lead approves the drawing before T-0328 and T-0329 build it.

The repository, packages and code keep the name `soccer-cards`. Only what a
player sees changes.

## Context

- `prototype/soccer-cards-prototype.html`: the `<title>`, the masthead
  `<h1>` (around line 473) and the card back's brand line (the
  `.brand` span, around line 1027) say "Soccer Cards".
- `apps/web/static/icons/icon.svg`: today's icon (two tilted cards and a
  ball), for the grid, the stripes and the safe circle it uses.
- `docs/design/brand-kit.md`: "The idea", the colour tokens, the
  `text-masthead` row that quotes "Soccer Cards", and the press shadow.
- AGENTS.md rule 8: our own drawing. No crest, logo, kit badge, shield or
  anything that looks like a club or league mark.

### The icon: ball in motion

One SVG on a 512 grid, drawn inline in the prototype:

- Background: the dark pitch `#0c1914` with the mown stripes in
  `#10211a`, full bleed (Android crops it to its own shape).
- One bold football, larger than today's (about 55% of the width), white
  with `card-ink` `#0e1512` panels and a thick `card-ink` outline, with a
  solid offset shadow like `shadow-press`.
- Speed streaks behind it, trailing down-left, in `booking` yellow
  `#ffc93c` and `ctrl` green `#2fcb7a`, with rounded ends, so the ball
  reads as moving up and to the right.
- Everything that matters sits inside the central circle of 80% diameter.
- No text. It must read at 48px and at 32px (favicon).
- A one-colour version (ball outline, panels and streaks as one solid
  colour on transparent) for Android themed icons.

## Acceptance criteria

- The prototype's `<title>`, masthead and card-back brand say "Ball
  Mastery". No player-visible "Soccer Cards" is left in the prototype.
- The masthead still fits on one line at 360px wide in both themes.
- The prototype has an "App icon" panel, reached from the masthead or the
  page foot, that shows the full icon at 192px, 48px and 32px, the icon
  inside a circle mask and a rounded-square mask, and the one-colour
  version, on the light and the dark pitch.
- `brand-kit.md` names Ball Mastery in its title line and the
  `text-masthead` row, and has a short "App icon" section describing the
  icon above.

## Edge cases

- The longer name in the masthead at 320px wide and with 200% text zoom.
- The card back's brand line on the smallest card (team grid): it may
  wrap or shrink, but not overflow the card.
- The icon in light mode next to the light pitch.

## Tests

The prototype has no test suite. The lead opens the prototype at 360px in
both themes and checks each acceptance criterion by eye, then sends it to
the tech lead.

## Out of scope

- Anything under `apps/` (T-0328 and T-0329 build it).
- README, the feature list and any other doc that names the project.
- The tab bar redraw (ADR 0010 D7), which is a separate task.

---
id: T-0329
title: Draw the ball-in-motion app icon on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/static/icons/**
  - apps/web/static/screenshots/**
  - apps/web/tests/install.spec.ts
dependencies:
  - T-0327
  - T-0328
max_changed_lines: 200
status: ready
---

## Goal

The installed game shows the new "ball in motion" icon the tech lead
approved in the prototype (T-0327), in place of the two tilted cards. The
install sheet's screenshots show the new name from T-0328.

## Context

- `prototype/soccer-cards-prototype.html` after T-0327: the "App icon"
  panel holds the approved full and one-colour SVGs. Copy them; don't
  redraw them.
- `apps/web/static/icons/icon.svg` and `icon-monochrome.svg`: replace
  their contents.
- `apps/web/scripts/render-icons.ts`: run it unchanged to write the six
  PNGs. `apps/web/scripts/render-screenshots.ts`: run it unchanged against
  a built preview to write `packs.png` and `games.png`. Both header
  comments say how. Commit the PNGs.
- `apps/web/tests/install.spec.ts`: the icon checks from T-0314
  (sizes, the maskable safe circle).

## Acceptance criteria

- `icon.svg` and `icon-monochrome.svg` match the prototype's approved
  drawing.
- All six PNGs are rendered again from them, at the sizes the manifest
  claims.
- The maskable icon is still only pitch or stripe outside the 80% safe
  circle, and the monochrome icon is transparent at its corners.
- `packs.png` and `games.png` are rendered again and show "Ball Mastery".

## Edge cases

- The 32px favicon: the ball must still read as a ball.
- Android's themed icon uses the monochrome PNG.

## Tests

- end-to-end: `tests/install.spec.ts`: a new check reads the centre pixel
  of `icon-512.png` and finds the ball's white (not the old yellow card),
  so the old artwork can't come back unnoticed. The existing icon checks
  still pass.

## Out of scope

- The manifest, `app.html` and any page (T-0328).
- The two render scripts: run them, don't change them.

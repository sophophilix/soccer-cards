---
id: T-0319
title: Finish the app manifest for the Android launcher
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/static/manifest.webmanifest
  - apps/web/static/screenshots/**
  - apps/web/scripts/render-screenshots.ts
  - apps/web/tests/install.spec.ts
dependencies:
  - T-0314
max_changed_lines: 250
status: ready
---

## Goal

On Android, a long press on an app's icon shows shortcuts into the app, and
Chrome's install sheet looks like a Play Store listing when the manifest
has screenshots and a description. Both make Soccer Cards feel like a real
app on the tech lead's Pixel.

## Context

- `apps/web/static/manifest.webmanifest` from T-0314.
- `apps/web/tests/install.spec.ts` from T-0314.
- Routes: `/packs`, `/cards`, `/match`, `/games/training`.
- AGENTS.md rule 8 and ADR 0003: a player photo must show with its credit.
  The install sheet can't show a credit, so no screenshot shows a player
  photo. Use screens and state where every card draws the avatar, or
  screens with no card.
- AGENTS.md rule 6: any saved state the script sets up is invented.

## Acceptance criteria

- The manifest has four `shortcuts`: "Open a pack" (`/packs`), "My cards"
  (`/cards`), "Play a match" (`/match`) and "Training"
  (`/games/training`), each with a `short_name` and the 192 icon.
- The manifest has two or three `screenshots`, portrait, `form_factor:
"narrow"`, 1080 by 2400 or near it, PNG or WebP, each with a `label`
  that says in plain words what it shows.
- `scripts/render-screenshots.ts` takes them from the built preview with
  Playwright, in dark mode, and says at the top how to run it again.
- No screenshot shows a player photo.
- Each shortcut URL is inside the manifest's `scope` and loads.

## Edge cases

- A shortcut path that doesn't exist: the test fails.
- A screenshot that doesn't have the size the manifest claims: the test
  fails.

## Tests

- end-to-end: `tests/install.spec.ts`: each shortcut's URL loads with a
  200, each screenshot is served with its declared size, and no screenshot
  file is missing.

## Out of scope

- Anything else in the manifest.
- Shortcut-specific icons.

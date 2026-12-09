---
id: T-0292
title: Show the card's front in the prototype's detail view in WebKit
component: docs
kind: fix
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
dependencies:
  - T-0289
max_changed_lines: 40
status: ready
---

## Goal

In WebKit, the prototype's card detail view shows the card's back, mirrored,
when it should show the front. Chromium shows the front. This task makes
WebKit show the front too, and the back only after Flip.

## Context

- The lead found this on 2026-12-09 while checking T-0289 in Playwright's
  `webkit` (1.65.0), opening the file from disk. Before T-0289, WebKit drew
  no cards at all, so the bug was hidden.
- The flip uses `.inner` with `transform-style: preserve-3d` and two
  `.face` elements with `backface-visibility: hidden` (around line 210).
  Each `.face` also has `overflow: hidden` and a border radius, and `.card`
  sets `container-type: inline-size`. WebKit is known to flatten 3D
  rendering in some of these cases. Find the actual cause. Don't assume it.
- Headless WebKit and Safari can differ. If the change can't be checked in
  Safari, say so in the hand-back.

## Acceptance criteria

- In WebKit from disk, tapping a card in the Cards view shows its front,
  not mirrored text.
- Flip shows the back, readable left to right. Flip again shows the front.
- The tilt on drag still works on the big card.
- In Chromium, the detail view looks as it did before the change.

## Edge cases

- `prefers-reduced-motion: reduce`: the flip still swaps the faces.
- The reveal after opening a pack uses the same card markup. Check it in
  WebKit too.

## Tests

- manual: screenshots of the card detail, front and back, in WebKit and
  Chromium, before and after. Report them in the hand-back.

## Out of scope

- Any other prototype change.

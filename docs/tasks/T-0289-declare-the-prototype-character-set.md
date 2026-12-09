---
id: T-0289
title: Declare the prototype's character set
component: docs
kind: fix
agent: web-implementer
paths:
  - prototype/soccer-cards-prototype.html
dependencies:
  - T-0287
max_changed_lines: 10
status: ready
---

## Goal

The prototype has no `<!doctype html>` and no `<meta charset="utf-8">`.
Opened from disk in Safari, it is read as Windows-1252. "★" shows as
"â˜…", "×2" as "Ã—2", and the cards draw blank. The tech lead saw this
on 2026-12-05. The lead checked in WebKit that adding the two lines
fixes all three.

## Context

- `prototype/soccer-cards-prototype.html` starts with `<title>`. It was
  first drawn as an artifact, which serves it as UTF-8, so the problem
  never showed there.
- Chromium guesses UTF-8 and draws it correctly, which is why earlier
  hand checks passed.

## Acceptance criteria

- The file starts with `<!doctype html>`, then `<meta charset="utf-8">`
  before any other element.
- Opened from disk in WebKit (Playwright `webkit`) with saved cards, the
  collection shows card faces, "★ Favourites" and "×2".
- Nothing else in the file changes.

## Edge cases

- The doctype moves the page from quirks mode to standards mode. Check
  that the Cards, Packs, Games and Training views still look as they did
  in Chromium.

## Tests

- manual: screenshots of the Cards view and a card's detail, in WebKit
  and Chromium, before and after. Report them in the hand-back.

## Out of scope

- Any other prototype change.

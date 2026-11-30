---
id: T-0256
title: Refuse line and paragraph separators in a card title
component: schema
kind: fix
agent: web-implementer
paths:
  - packages/schema/schemas/v1/player.schema.json
  - packages/schema/src/player-card-fields.test.ts
  - packages/schema/src/generated/**
dependencies: []
max_changed_lines: 60
status: ready
---

## Goal

The T-0245 implementer noticed that `cardTitle` lets through U+2028 and U+2029,
which `changes` in `sounds.schema.json` refuses. A card title is shown on cards,
so it should refuse them too.

## Context

- `packages/schema/schemas/v1/player.schema.json`, `cardTitle` (line 97).
- `packages/schema/schemas/v1/sounds.schema.json`, `changes` (T-0245).

## Acceptance criteria

- `cardTitle` refuses U+2028 and U+2029 anywhere in the text.
- Every published player still passes.

## Edge cases

- A separator as the first character and in the middle: both refused.

## Tests

- unit: `player-card-fields.test.ts`: both separators refused, at the start and in the middle.

## Out of scope

- Other fields. Zero-width characters.

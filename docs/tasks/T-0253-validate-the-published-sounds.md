---
id: T-0253
title: Validate a published sound list and its files
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/validate.py
  - data/pipeline/tests/test_validate.py
dependencies: []
max_changed_lines: 250
status: ready
---

## Goal

ADR 0015 D4 and D6: before T-0233 can publish `sounds.json` and `sounds/`, the
API check must accept them and hold them to the schema. Today `validate()` refuses
both as unknown files.

## Context

- `data/pipeline/src/soccer_cards_data/validate.py`: `COLLECTIONS`, `ROOT_ENTRIES`,
  `_refuse_unknown_files`, and how `photos/` is checked.
- `packages/schema/schemas/v1/sounds.schema.json` (T-0231, T-0245).
- The T-0233 implementer's finding, 2026-11-30: `validate()` raises "sounds.json is
  not an API file" and "sounds is not an API file".

## Acceptance criteria

- `sounds.json` and `sounds/` are allowed at the API root. Both are optional, so
  today's committed folder, which has neither, still passes.
- When `sounds.json` is present, it is checked against `sounds.schema.json`.
- `sounds/` may hold only `.mp3` files, with names that match the schema's `uri`
  pattern, and no folders.
- Each `uri` in `sounds.json` names a file in `sounds/` whose size equals its `bytes`.
  Every file in `sounds/` is listed, and no two entries share a `uri`.
- The files in `sounds/` total 2,000,000 bytes or less.
- `sounds/` without `sounds.json`, or `sounds.json` without `sounds/`, is refused,
  unless the list is empty.

## Edge cases

- A listed file that is missing, an unlisted file, a size mismatch, a `.ogg`, a
  sub-folder and a total of 2,000,001 bytes: each is refused with the name.
- An empty list with no folder passes.

## Tests

- unit: `test_validate.py`: a valid sound list and folder pass; the folder is
  optional; each edge case is refused.

## Out of scope

- Writing the files (T-0233). `index.json` listing sounds (T-0233).

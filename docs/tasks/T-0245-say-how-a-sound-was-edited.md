---
id: T-0245
title: Say in a sound's credit how the file was edited
component: schema
kind: feature
agent: web-implementer
paths:
  - packages/schema/schemas/v1/sounds.schema.json
  - packages/schema/schemas/v1/examples/sounds.example.json
  - packages/schema/src/generated/sounds.schema.d.ts
  - packages/schema/src/sounds.test.ts
dependencies: []
max_changed_lines: 150
status: ready
---

## Goal

ADR 0015 Amendment 1, D4: a published loop is cut from a longer file, and CC BY
asks the credit to say so. The sound list gains an optional `changes` text.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1, D4.
- `packages/schema/schemas/v1/sounds.schema.json` (T-0231), its `soundAttribution`.

## Acceptance criteria

- `soundAttribution` has an optional `changes` string: plain text, 1 to 200
  characters, no `<`, `>` or line break, for example "Cut to a 25-second loop
  with faded ends".
- A sound without `changes` still passes, so the existing example stays valid.
- The example gains one sound with `changes`.
- The generated type has `changes?: string`.

## Edge cases

- An empty string, a string of only spaces, and a 201-character string are refused.
- Markup (`<b>`) and a line feed are refused.

## Tests

- unit: `packages/schema/src/sounds.test.ts`: `changes` accepted when present and
  plain, refused for each edge case, and optional.

## Out of scope

- The pipeline writing `changes` (T-0233) and the site showing it (T-0251).

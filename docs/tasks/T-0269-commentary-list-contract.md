---
id: T-0269
title: Add the commentary list contract
component: schema
kind: feature
agent: web-implementer
paths:
  - packages/schema/schemas/v1/commentary.schema.json
  - packages/schema/schemas/v1/examples/commentary.example.json
  - packages/schema/src/generated/commentary.schema.d.ts
  - packages/schema/src/index.ts
  - packages/schema/src/commentary.test.ts
  - packages/schema/src/examples.test.ts
  - packages/schema/src/design-lint.test.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 3 publishes the spoken commentary as its own list,
`commentary.json`, beside `sounds.json`. Add its JSON Schema and types so
the pipeline and the site share one contract.

## Context

- ADR 0015, Amendment 2 (D5, D7) and Amendment 3 (D4, D5, D6).
- `packages/schema/schemas/v1/sounds.schema.json`, its example, its
  generated types and `src/sounds.test.ts` are the pattern to follow.
- The line list the clips come from: `data/voice/lines.toml` and its
  rules in `data/voice/make_lines.py` (events, levels, tags, kinds).
- Skills: `ts-standards`, `ts-testing`, `game-data-api`.

## Acceptance criteria

- `commentary.schema.json` (`$id` `commentary.schema.json`, title
  `CommentaryList`) describes `{ "credit": ..., "lines": [...] }`.
- `credit` names the voice programs: `voices` (plain text, such as
  "Computer voices made with Kokoro and Chatterbox") and `programs`, a
  list of `{ title, licenseCode, sourceUri }` (`title`, not `name`:
  ADR 0005 D2's design lint keeps `name` for resource names) where `licenseCode` is
  `Apache-2.0` or `MIT` and `sourceUri` is an `https` address.
- Each line has:
  - `id` (pattern `^[a-z0-9][a-z0-9-]{0,62}$`)
  - `speaker` (`lead` or `second`)
  - `event` (the events in `make_lines.py`)
  - `level` (`calm`, `building` or `huge`), required for `lead` and
    absent for `second`
  - `tags` (from the tag list in `make_lines.py`) and `kind`
    (`feeling` or `view`), both required for `second` and absent for
    `lead`
  - `text`, plain text with the same character rules as a sound's
    `changes`, at most 120 characters
  - `uri` (pattern `^commentary/[a-z0-9][a-z0-9-]{0,62}\.mp3$`)
  - `bytes` (1 to 60000)
- `lines` holds at most 200 items.
- The example has one lead line and one second line, invented, and
  passes the schema.
- `SCHEMA_PATHS` lists the schema, and `index.ts` exports
  `CommentaryList`, `CommentaryLine` and `CommentaryCredit`. The
  generated types match the schema (the existing generate-types test).

- A new schema needs one entry each in `examples.test.ts` (`VALIDATORS`)
  and `design-lint.test.ts` (the list of schema files), and passes every
  design lint rule; no lint exception.
- The change, generated types included, stays within 400 lines. Share
  the common line fields between the lead and second shapes (for example
  with `allOf` and `unevaluatedProperties: false`) rather than repeating
  them. If it still can't fit, stop and tell the lead.
  (Added 2026-12-01 after the first attempt came to 442 lines.)

## Edge cases

- A lead line with `tags`, or a second line with a `level`: refused.
- A `uri` with a host, `..`, or outside `commentary/`: refused.
- A `text` with a control character, `<`, or a direction override:
  refused.
- `bytes` of 0 or over 60000: refused.

## Tests

- unit: `packages/schema/src/commentary.test.ts`: the example passes,
  and each edge case above is refused, in the style of `sounds.test.ts`.

## Out of scope

- The index entry and the pipeline that writes the file (T-0271).
- Any web code.

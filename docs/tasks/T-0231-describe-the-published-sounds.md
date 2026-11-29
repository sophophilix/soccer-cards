---
id: T-0231
title: Describe the published sounds in the API schema
component: schema
kind: feature
agent: web-implementer
paths:
  - packages/schema/schemas/v1/sounds.schema.json
  - packages/schema/schemas/v1/index.schema.json
  - packages/schema/schemas/v1/examples/**
  - packages/schema/src/generated/**
  - packages/schema/src/index.ts
  - packages/schema/src/*.test.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

ADR 0015 D4 and D6: the site will play real crowd sounds, music and
recorded lines, each with a free licence and a credit. This task sets the
contract first: a `sounds.json` list in the static API that names each
sound file, its job and its credit.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D4, D5 and D6.
- `packages/schema/schemas/v1/credits.schema.json`: the photo credit shape
  (`author`, `licenseCode`, `sourceUri`) to reuse.
- `packages/schema/schemas/v1/index.schema.json`: lists the API's files.

## Acceptance criteria

- `sounds.schema.json` describes `{ "sounds": [ ... ] }`. Each sound has:
  - `role`: one of `crowd`, `goal-roar`, `whistle`, `kick`, `music-match`,
    `music-games`, or `line-` followed by a lowercase slug
  - `uri`: `sounds/<slug>.mp3`
  - `bytes`: a whole number from 1 to 2000000
  - `attribution`: the same `author` and `sourceUri` rules as a photo
    credit, with `licenseCode` limited to `CC0-1.0`, `CC-PDM-1.0` or a
    `CC-BY-*` code. A share-alike code is refused (D4 names CC0 and CC BY
    only).
- `index.schema.json` accepts `sounds` as a listed file.
- The generated TypeScript types include the new schema, and
  `packages/schema` exports them.
- An example file passes, and one bad example per rule is refused.

## Edge cases

- Two sounds with the same `uri`: the schema can't refuse it, so a test
  states that the pipeline owns that check (T-0232).
- A `role` with an uppercase letter or a space: refused.
- A `CC-BY-SA-4.0` code: refused.

## Tests

- unit: the schema tests in `packages/schema/src/`: the good example, each
  refused field above, and the index entry.

## Out of scope

- The pipeline, the sound files, the credits page and playing anything.

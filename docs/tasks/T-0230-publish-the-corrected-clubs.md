---
id: T-0230
title: Publish the corrected clubs
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/build.py
  - data/pipeline/tests/test_build.py
  - data/pipeline/tests/test_published_api.py
  - data/pipeline/ids.toml
  - data/api/v1/**
dependencies:
  - T-0220
max_changed_lines: 400
status: ready
---

## Goal

T-0220 loads the checked club corrections and applies them when a player
is normalised. This task wires them into `scdata build` and publishes the
corrected data, so Bühl, Kiedrzynek and the others show their real clubs.

## Context

- `data/pipeline/grades/clubs.toml` and `grades.py` (T-0220).
- `data/pipeline/src/soccer_cards_data/build.py`: the build.
- `data/pipeline/ids.toml`: the slug registry the build writes for new
  clubs.
- `game-data-api` skill: every fact has a source and a retrieve date.

## Acceptance criteria

- The build publishes the listed club as the player's current club, with
  its name and slug from Wikidata like any other club, and the
  correction's page and date as the source.
- A correction whose player isn't in the set, or whose club Q-id isn't a
  football club or doesn't exist, stops the build with a message naming
  the line.
- When Wikidata already shows the listed club as current, the build prints
  that the correction can be removed, and still builds.
- The committed `data/api/v1` changes only for the corrected players and
  the clubs they need. Unrelated Wikidata drift from the rebuild is left
  out and named in the report.

## Edge cases

- A correction to a club with no other player in the set: a new club file
  and a new line in `ids.toml`.
- A club no one references any more after the corrections is dropped.

## Tests

- unit: `test_build.py`: a correction publishes the listed club, an
  unneeded correction is reported, a bad club stops the build.
- `test_published_api.py`: the corrected players show their new clubs.

## Out of scope

- Refreshing the rest of the data from Wikidata, `scdata check`, and any
  grade.

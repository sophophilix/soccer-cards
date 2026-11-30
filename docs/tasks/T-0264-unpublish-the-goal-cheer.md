---
id: T-0264
title: Remove the goal cheer from the published sounds
component: data
kind: fix
agent: data-implementer
paths:
  - data/pipeline/grades/sounds.toml
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_published_api.py
  - data/api/v1/sounds.json
  - data/api/v1/sounds/**
dependencies: []
max_changed_lines: 80
status: ready
---

## Goal

ADR 0015 Amendment 2 drops the goal cheer. After T-0263 the site no
longer plays it, so stop publishing it: remove the `goal-roar` entry and
its file, which also frees about 59 KB of the 2 MB sound budget.

## Context

- ADR 0015, Amendment 2, D3 and D6.
- `data/pipeline/grades/sounds.toml`: the `goal-roar` entry (`Hurray.ogg`).
- `data/pipeline/src/soccer_cards_data/grades.py`: the role pattern lists
  `goal-roar`.
- `data/api/v1/sounds.json` and `data/api/v1/sounds/goal-roar.mp3`.
- Run T-0263 first, and after T-0258, which also writes `data/api/v1`.

## Acceptance criteria

- `sounds.toml` has no `goal-roar` entry, and the role pattern no longer
  accepts `goal-roar`.
- `sounds.json` lists 4 sounds: `crowd`, `kick`, `music-match`, `whistle`,
  each with its credit unchanged.
- `data/api/v1/sounds/goal-roar.mp3` is deleted, and the published files
  match what the pipeline builds.
- `make check COMPONENT=data` passes.

## Edge cases

- A shortlist entry with role `goal-roar` is refused by the role check.

## Tests

- unit: `data/pipeline/tests/test_grades.py`: the shortlist holds the 4
  roles, and a `goal-roar` role is refused.
- unit: `data/pipeline/tests/test_published_api.py`: the published roles
  are the 4 above, each file present and within its size limit.

## Out of scope

- Any web change (T-0263).
- Commentary lines.

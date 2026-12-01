---
id: T-0277
title: Write the commentary into the published API
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/build.py
  - data/pipeline/src/soccer_cards_data/validate.py
  - data/pipeline/tests/test_build.py
  - data/pipeline/tests/test_validate.py
  - data/pipeline/tests/test_published_api.py
  - data/api/v1/commentary.json
  - data/api/v1/commentary/**
  - data/api/v1/index.json
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

The second half of publishing the commentary (ADR 0015 Amendments 2
and 3). T-0271 builds the list and checks the budget; this task writes
the list and the clips into `data/api/v1`, adds them to the index, and
teaches the validate stage to accept and check them.

## Context

- Run after T-0271 (`commentary.py` and `check_budget`).
- `build.py`: `LISTS`, the index and `_write_all`, which sorts every
  list. The commentary keeps the order of `lines.toml`.
- `validate.py`: `ROOT_ENTRIES` refuses any file it does not know;
  `_check_sounds` is the model for checking the clips.
- The generated `commentary.json` and the clips do not count toward the
  line limit.
- Skills: `game-data-api`, `python-standards`, `python-testing`.

## Acceptance criteria

- The build writes `data/api/v1/commentary.json` in the order of
  `lines.toml`, and `commentary/<id>.mp3` copied byte for byte from
  `data/voice/chosen/<id>.mp3`. It stops when T-0271's checks refuse.
- `index.json` lists `commentary` after `sounds`, in the same form as
  the other lists. The data version moves as for any change.
- The validate stage accepts `commentary.json` and the `commentary/`
  folder, checks the list against its schema, checks that ids and
  `uri`s are unique, that every listed clip exists at its listed size
  and that no clip is unlisted, and applies the 2,000,000 byte limit to
  sounds and commentary together.
- `make check COMPONENT=data` passes, and the published files match
  what the pipeline builds.

## Edge cases

- A failed build keeps the old output.
- A clip changed on disk moves the data version.

## Tests

- unit: `data/pipeline/tests/test_build.py`: the build writes the list
  and the clips; a line without a clip stops the build and keeps the
  old output; a changed clip moves the data version.
- unit: `data/pipeline/tests/test_validate.py`: an unlisted clip, a
  clip at the wrong size, a missing clip, a repeated id or `uri`, and
  sounds plus commentary over the limit are each refused.
- unit: `data/pipeline/tests/test_published_api.py`: the published
  list is valid, every clip exists, the credit names both programs, and
  sounds plus commentary are under 2,000,000 bytes.

## Out of scope

- Any web code, including the credits page.
- Changing a line or a take.

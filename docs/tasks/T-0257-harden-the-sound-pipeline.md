---
id: T-0257
title: Close the sound pipeline's review findings
component: data
kind: fix
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/loops.py
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/src/soccer_cards_data/build.py
  - data/pipeline/src/soccer_cards_data/validate.py
  - data/pipeline/tests/test_loops.py
  - data/pipeline/tests/test_sounds.py
  - data/pipeline/tests/test_build.py
  - data/pipeline/tests/test_validate.py
dependencies: []
max_changed_lines: 250
status: ready
---

## Goal

Close the open findings from the T-0246, T-0252, T-0253 and T-0233 reviews.

Start after T-0254 is merged, because both change `loops.py`.

## Context

- T-0233 round 2 F1 (should_fix): `ffmpeg` reads downloaded bytes with the `file`
  protocol and no input format forced, and nothing checks that the source is an MP3.
- T-0233 round 2 F2: `_check_mp3` in `build.py` raises `IndexError` on a 1-byte file.
- T-0246 round 2 F1: `cut_loop` catches only `FileNotFoundError`, so other `OSError`s escape.
- T-0252 F1: the looped branch in `sounds.py` skips the MIME check an unlooped `.mp3` gets.
- T-0252 F2: no tests for "has no known length", or for a cut of exactly 600,000 bytes.
- T-0253 F1: a regular file named `sounds` at the API root passes `validate()`.

## Acceptance criteria

- The loop source's bytes are checked to start like an MP3 before `ffmpeg` runs,
  and `-f mp3` comes before `-i` for a local source.
- `_check_mp3` refuses a file shorter than 2 bytes with `BuildError`.
- Any `OSError` from running `ffmpeg` becomes `LoopError`.
- A looped source gets the same MIME check as an unlooped `.mp3`.
- A `sounds` entry at the API root that isn't a folder is refused.

## Edge cases

- A source that starts with `ID3`, and one that starts with a frame sync: both accepted.
- A source that starts with `<html`: refused before `ffmpeg` runs.

## Tests

- unit: `test_loops.py`: the MP3 check before `ffmpeg`, `-f mp3` in the argument
  list, and a `PermissionError` that becomes `LoopError`.
- unit: `test_build.py`: a 1-byte file refused.
- unit: `test_sounds.py`: the MIME check on a loop, "has no known length", and a
  cut of exactly 600,000 bytes kept.
- unit: `test_validate.py`: a regular file named `sounds` refused.

## Out of scope

- Changing which sounds are listed, or the size limits.

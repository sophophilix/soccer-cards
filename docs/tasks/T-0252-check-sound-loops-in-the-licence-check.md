---
id: T-0252
title: Check each listed loop's size and length in the sound check
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/src/soccer_cards_data/sounds.py
  - data/pipeline/tests/test_sounds.py
  - data/pipeline/tests/fixtures/sounds/**
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

ADR 0015 Amendment 1, D4 and D6: the sound check cuts each listed loop with
T-0246's cutter, and applies the size limit to the loop, not to the long file
on Commons.

Start after T-0246 is merged. The first build of this part is on branch
`wip/T-0246-full` (`sounds.py` and `test_sounds.py`). Start a new branch from
`main` and take it from there.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, Amendment 1.
- `data/pipeline/src/soccer_cards_data/sounds.py`: `check_sound`, `check_sounds`,
  `MAX_SOUND_BYTES`, `MAX_TOTAL_BYTES`.
- `data/pipeline/src/soccer_cards_data/loops.py` and the loop fields in `grades.py` (T-0246).

## Acceptance criteria

- `check_sound` and `check_sounds` take an optional cut function, defaulting to
  T-0246's cutter, so tests never run `ffmpeg`.
- The source limit for a looped file is 8 MB. The 600 KB limit applies to the cut
  loop, checked after cutting. A file without a loop keeps the 600 KB check.
- A kept loop reports its cut size and a `changes` note, for example "Cut to a
  25-second loop with faded ends".
- The 2 MB total counts cut sizes.
- A cutter error refuses that sound with its reason. It doesn't crash the check.

## Edge cases

- `loop_start + loop_seconds + 1.5` is longer than the file's duration from Commons: refused.
- A loop over 600 KB after cutting: refused, naming its size.
- A loop source of exactly 8 MB passes; one byte more is refused.

## Tests

- unit: `test_sounds.py`: the 8 MB source limit, the 600 KB limit after the cut,
  a loop too long for the file, `changes` on a kept loop, the total from cut sizes,
  and a cutter error refused. The cutter is faked.

## Out of scope

- The cutter itself (T-0246). Writing files to `data/api/v1` (T-0233).

---
id: T-0265
title: Write the commentary lines and the script that voices them
component: data
kind: feature
agent: data-implementer
paths:
  - data/voice/**
  - .gitignore
dependencies:
  - kokoro-onnx
  - chatterbox-tts
  - soundfile
max_changed_lines: 400
status: ready
---

## Goal

ADR 0015 Amendment 2 sets two commentators: a lead who calls the action
at three levels and a second who answers with feeling or another view.
Write the list of lines and a script that voices them on the team's
computer, so the tech lead can listen to the takes and pick the best.
Nothing is published yet.

## Context

- ADR 0015, Amendment 2: D4 (making the voices), D5 (two commentators)
  and D7 (spoken lines shown as text).
- The tech lead approved a sample made this way on 2026-11-30:
  - Kokoro v1.0 (`kokoro-onnx`) makes a reference clip of each base
    voice, `am_onyx` (lead, `en-us`) and `bm_daniel` (second, `en-gb`),
    from one neutral sentence of about 9 seconds.
  - Chatterbox (`ChatterboxTTS.from_pretrained`, device `mps` when
    available) speaks each line with `audio_prompt_path` set to that
    reference clip. Feeling settings used: lead calm `exaggeration` 0.6
    `cfg_weight` 0.45, building 0.8 / 0.35, huge 1.1 / 0.3; second 0.5 /
    0.5, and 0.8 / 0.4 after a goal.
- Kokoro model files come from the `thewh1teagle/kokoro-onnx` release
  `model-files-v1.0`. Their SHA-256 values:
  - `kokoro-v1.0.onnx`:
    `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5`
  - `voices-v1.0.bin`:
    `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`
- The card match's events are in `apps/web/src/routes/match/commentary.ts`
  and `MatchStage.svelte`: kick-off, a moment (ball won, shot, then goal,
  save or wide), half time, full time and penalty kicks (goal, save, miss).
- Skills: `python-standards`, `python-style-guide`, `child-safety-privacy`.

## Acceptance criteria

- `data/voice/` is its own `uv` project (`pyproject.toml`, `uv.lock`) with
  the three dependencies above. It is not part of the pipeline, the site
  or CI.
- `data/voice/lines.toml` holds the smallest set that covers every
  event and level below (about 45 lines); T-0266 adds the rest for
  variety (split 2026-12-01 for the size limit, after the voice
  weights were pinned and checked). Each line has a unique
  `id`, `speaker` (`lead` or `second`), `event`, `level` (lead only:
  `calm`, `building` or `huge`), `tags` (second only: the moments it suits,
  such as `late-goal`, `equaliser`, `second-miss`, `big-lead`, `any`) and
  `text`.
- Every event has lines at every level it can reach, and the second
  commentator has both kinds of answer, feeling and another view, for
  goals, misses, saves, kick-off and full time.
- No line names a player. The opponent is "the AI". No line mocks a
  player or the child, or uses words unsuitable for a young child.
- `uv run python make_lines.py --takes 3` downloads the Kokoro files to a
  cache outside the repository, refuses them unless the SHA-256 matches,
  makes the two reference clips, and writes 3 takes of each line as mono
  MP3s to `data/voice/takes/`, which `.gitignore` keeps out of git.
- `--only <id>` makes the takes of one line again. Each take's seed is
  recorded so a take can be made again exactly.
- `make_lines.py` passes `ruff` and `mypy`, and has a test of the line
  list rules that runs without the voice packages.

## Edge cases

- A duplicate `id`, an unknown event, level or tag, a lead line with
  tags, or a second line with a level: the line list check fails with the
  line's `id`.
- A text with a digit: refuse it; numbers are spelled out so they are
  spoken the same way every time.
- A model file with the wrong SHA-256: stop before loading it.

## Tests

- unit: `data/voice/tests/test_lines.py`: the shipped `lines.toml` passes
  every rule above, and each broken line in the edge cases is refused.
- unit: `data/voice/tests/test_lines.py`: the checksum check refuses a
  file whose SHA-256 differs.

## Out of scope

- Publishing clips, `sounds.json` or a new API file.
- The web app.
- Choosing takes: the tech lead picks them by ear after this task.

---
id: T-0266
title: Add about 75 more commentary lines for variety
component: data
kind: feature
agent: data-implementer
paths:
  - data/voice/lines.toml
  - data/voice/tests/**
  - data/voice/make_lines.py
dependencies: []
max_changed_lines: 160
status: ready
---

## Goal

T-0265 was split for the size limit, so its line list holds the
smallest set that covers every event and level, about 45 lines. ADR 0015 Amendment 2 D5 plans about 120, because repetition is the
biggest risk with recorded commentary. Add about 75 lines, mostly extra
versions of the moments a child hears most, so the same words come back
less often.

## Context

- ADR 0015, Amendment 2, D5 and D7.
- `data/voice/lines.toml` and its rules in `data/voice/make_lines.py`
  (`check_lines`, `check_coverage`), from T-0265. Follow its fields:
  `id`, `speaker`, `event`, `level` (lead), `tags` and `kind` (second).
- The lines T-0265 took out to fit its size limit are listed in the
  lead's note `.sdlc/notes/T-0266-lines-to-restore.md` in the main
  checkout, which the lead pastes into the agent's prompt. Put them back
  first, then write new ones. The second commentator needs half-time and
  penalty answers again.
- T-0265 also dropped the error when `--only` names an unknown id.

## Acceptance criteria

- `lines.toml` holds 115 to 125 lines, and every existing rule still
  passes.
- Most new lines are extra versions for the common moments: ball won,
  shot, wide and save at calm and building, and second-commentator answers
  tagged `any`.
- Goals and full time get at least 2 more versions at each level, lead
  and second.
- The same rules as T-0265: no player names, the opponent is "the AI", no
  digits, friendly words only, nothing that mocks a player or the child.
- No two lines have the same text.
- `make_lines.py --only <id>` with an unknown id stops with an error
  that names the id. This is the only change to `make_lines.py`.

## Edge cases

- Two lines with the same text, ignoring case and punctuation: the test
  fails, naming both ids.

## Tests

- unit: `data/voice/tests/test_lines.py`: the shipped list has 115 to 125
  lines and passes every rule, and no two lines share a text once case and
  punctuation are ignored.

## Out of scope

- The voice script's settings, pins and packages.
- Making or choosing takes, and publishing anything.

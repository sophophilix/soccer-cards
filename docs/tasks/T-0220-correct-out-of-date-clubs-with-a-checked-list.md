---
id: T-0220
title: Load a checked list of club corrections
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/clubs.toml
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/src/soccer_cards_data/normalise.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_normalise.py
dependencies:
  - T-0207
max_changed_lines: 400
status: ready
---

## Goal

Wikidata is behind on some transfers, so a few cards show a club the
player has left. Children see the club on the card back and in Guess the
Club. Wave 1 found these, all checked against Wikipedia by the batch
agents and reviewers:

- Bühl: published Freiburg, plays for Bayern Munich (women).
- Oberdorf: published SGS Essen, plays for Bayern Munich (women).
- Zeller: published Hoffenheim, plays for 1. FC Köln (women).
- Tufeković: published Hoffenheim, plays for VfL Wolfsburg (women).
- Philtjens: published Fiorentina, plays for Sassuolo (women).
- Banušić: published Parma, plays for Napoli (women).
- Bergamaschi: published AC Milan, plays for Roma (women).
- Bonansea: published Juventus, on loan at San Diego Wave.
- Kiedrzynek: published under the men's club, Paris Saint-Germain FC
  (`clubs/paris-saint-germain-fc`). Her club is a women's team. Check her
  current women's club on Wikipedia, for example Paris Saint-Germain
  Féminine (`clubs/paris-saint-germain-feminine`).

This task adds a short, checked list of club corrections and applies it
when a player is normalised. T-0230 wires it into the build and publishes
the corrected data. The split keeps each change under 400 lines.

## Context

- `data/pipeline/src/soccer_cards_data/normalise.py`: the current club is
  the newest open club spell (`club_qid`).
- `data/pipeline/grades/overrides.toml` and `photos.toml`: the existing
  hand-kept lists, each line with a Q-id and a reason.
- `game-data-api` skill: every fact has a source and a retrieve date.

## Acceptance criteria

- `grades/clubs.toml` holds one line per corrected player: the player's
  Q-id, the club's Q-id, the Wikipedia page that shows the move, the date
  it was checked, and a short reason. It starts with the players above,
  each re-checked on Wikipedia before it is added. A player whose move
  can't be confirmed is left out and named in the report.
- `grades.py` loads the list and refuses a bad Q-id, a source that isn't
  an English Wikipedia page, a bad date and a missing reason, each with a
  message naming the line.
- Normalising a player with a correction makes the listed club the
  current club. The career spells are not rewritten.
- A correction to a men's club for a woman, or the reverse, is refused,
  unless the club's Q-id is the women's side.

## Edge cases

- Two lines for one player: refused.
- A correction to the club Wikidata already shows: reported as removable.

## Tests

- unit: `test_grades.py`: loading the list, the refusals.
- unit: `test_normalise.py`: a correction replaces the current club and
  leaves the spells alone, the men's and women's club refusal.

## Out of scope

- The build, the published data and `ids.toml` (T-0230).
- Fixing Wikidata itself, the duplicate Augsburg items, a league filter for
  `scdata check`, and any grade.

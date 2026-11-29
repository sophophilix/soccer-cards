---
id: T-0220
title: Correct out-of-date clubs with a checked list
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/clubs.toml
  - data/pipeline/src/soccer_cards_data/grades.py
  - data/pipeline/src/soccer_cards_data/normalise.py
  - data/pipeline/src/soccer_cards_data/build.py
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_normalise.py
  - data/pipeline/tests/test_build.py
  - data/pipeline/tests/test_published_api.py
  - data/api/v1/**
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

This task adds a short, checked list of club corrections that the build
applies, so the published club is right without waiting for Wikidata.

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
- The build publishes the listed club as the player's current club, with
  its name and slug from Wikidata like any other club, and the correction's
  page and date as the source.
- A correction whose player isn't in the set, or whose club Q-id isn't a
  football club, stops the build with a message naming the line.
- When Wikidata already shows the listed club as current, the build prints
  that the correction can be removed, and still builds.
- The career spells are not rewritten. Only the current club changes.

## Edge cases

- A correction to a club with no other player in the set: a new club file.
- A correction to a men's club for a woman, or the reverse: refused, unless
  the club's Q-id is the women's side.
- Two lines for one player: refused.

## Tests

- unit: `test_grades.py`: loading the list, the refusals.
- unit: `test_normalise.py`: a correction replaces the current club and
  leaves the spells alone.
- unit: `test_build.py`: an unneeded correction is reported.
- `test_published_api.py`: the corrected players show their new clubs.

## Out of scope

- Fixing Wikidata itself, the duplicate Augsburg items, a league filter for
  `scdata check`, and any grade.

---
id: T-0258
title: Grade and publish 39 players who complete national teams
component: data
kind: feature
agent: data-implementer
paths:
  - data/pipeline/grades/**
  - data/pipeline/ids.toml
  - data/api/v1/**
  - data/pipeline/tests/test_grades.py
  - data/pipeline/tests/test_published_api.py
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

Wave 2 of ADR 0008 D6: other major leagues and the national teams. The
tech lead said on 2026-11-30 to add more players "gradually in batches".
This first batch of 39 makes more national teams complete (ADR 0013 D1 and
D6: 5 players of one country, one a goalkeeper), so more children can build
a country and play another.

On `main` on 2026-11-30, 14 countries can field a team. Morocco, Canada, the
USA, Sweden and Japan have 5 or more players but no goalkeeper. Many more
have 2 to 4 players.

## Context

- ADR 0006 D2 and D4 (grades, tiers, overrides), ADR 0003 D1, D2 and D4
  (facts, photos, fetching), ADR 0008 D6 (who may be in the set).
- T-0140 is the pattern for a batch: follow how it wrote
  `grades/players.toml`, `grades/overrides.toml` and
  `grades/photos.toml`.
- Run `uv run --frozen scdata build` from `data/pipeline`. It writes
  `data/api/v1/` and `ids.toml`. The kit treats `data/api/**` as
  generated: it can't be edited by hand and doesn't count towards the line
  limit.
- `docs/product/feature-list.md`, P1 and P2. ADR 0013 D1 and D6.
- T-0203 to T-0207 (wave 1) are the pattern for a batch.

## Acceptance criteria

- 39 new players, each a Wikidata item with six grades from 1 to 5 and a
  one-line reason per grade that names a public, checkable fact. No number
  on the 1 to 99 scale, and no video game or card maker named.
- At least one goalkeeper each for Morocco, Canada, the USA, Sweden and Japan.
- The rest bring countries that have 2 to 4 players in the set up to at least 5,
  with a goalkeeper. Prefer countries from other continents than Europe.
- Every new player is a current senior international, or plays in a top
  division, by Wikidata. Any league is allowed.
- At least 8 of the 39 are women, and at least 8 are goalkeepers.
- At most 10 of the 39 share a national team. Players capped by
  under-represented national teams in the set (anything but Australia and
  England) are preferred.
- The report lists every country that can field a team after the batch, and
  the count before and after.
- Every player is a professional, aged 18 or over on 2026-11-30, with a
  public record. No youth, amateur or community players.
- An Icon override only for an all-time great, with the honours named
  (ADR 0006 D4). Most new players are expected to be BASE or RARE.
- No player already in the set is added again or regraded.
- The output was produced only by `scdata build`.
- The tests that pin the player count pin the new count, and the tier
  spread still lets `drawPack` run.
- The report lists the request count and time, the tier spread, the
  national team spread, and every player with an avatar instead of a photo
  and why.
- `make check COMPONENT=data` passes.

## Edge cases

- A player Wikidata can't resolve: drop them, pick another, and name the
  Q-id in the report.
- A player with no senior national team: allowed, and counted as "none" in
  the spread.
- A photo that isn't free or shows advertising: the avatar, with a reason
  in `photos.toml`.
- Two players with one name: the registry's birth-year slug (ADR 0005 D2).

## Tests

- `test_grades.py`: the real files load, with the new counts.
- `test_published_api.py`: the committed files match the schema, every
  photo has a credit, the count is the new count, and the tier spread lets
  `drawPack` run.

## Out of scope

- Grades of players already in the set, the formula, the site, the pack
  rules and the API v2 work.

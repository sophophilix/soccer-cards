---
id: T-0251
title: Credit each sound and music track in the guide
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/guide/**
  - apps/web/tests/guide.spec.ts
dependencies: []
max_changed_lines: 250
status: ready
---

## Goal

ADR 0015 D4: each published sound's credit is shown on the site. The guide
gains a "Music and sounds" section, which the credits page D4 asks for.

Start after T-0233 is merged.

## Context

- `docs/decisions/0015-music-sound-and-commentary.md`, D4 and Amendment 1.
- `data/api/v1/sounds.json` (T-0233), and `changes` from T-0245.
- `apps/web/src/routes/guide/GuideView.svelte`, and how photo credits are shown
  in `apps/web/src/routes/packs/card-props.ts`.

## Acceptance criteria

- The guide lists each sound once, as: what it is (for example "Music",
  "Crowd"), author, licence, changes when present, and a link to its Commons page.
- The text comes from `sounds.json`, read at build time, with no request to another host.
- Author and changes are shown as text, never as HTML.
- The section has a heading and works with a screen reader and the keyboard.

## Edge cases

- An empty sound list: the section says there is no recorded sound.
- A very long author name wraps and doesn't widen the page at 320 px.

## Tests

- component: `apps/web/src/routes/guide/GuideView.svelte.test.ts`: one row per sound, `changes` shown when present,
  markup in an author shown as text.
- end-to-end: `guide.spec.ts`: the section is reachable and has no horizontal scroll at 320 px.

## Out of scope

- Photo credits. The sound module.

---
id: T-0272
title: Gather every credit on one page for grown-ups
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/credits/**
  - apps/web/src/routes/guide/**
  - apps/web/tests/guide.spec.ts
  - apps/web/tests/a11y/home.spec.ts
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

The licences of the photos, the music, the sounds and the voice
programs ask that their makers are named (AGENTS.md rule 8, ADR 0015
D4). Today the sound credits sit in the Guide, which children read, and
the voice programs are credited nowhere. On 2026-12-01 the tech lead
chose one plain page for grown-ups that lists every credit: "yes go
ahead with the credits page". The Guide links to it, and photo credits
stay on the card backs too.

## Context

- Run after T-0277, which publishes `data/api/v1/commentary.json` with
  its `credit` (the voice programs, their licences and links).
- `data/api/v1/credits.json`: one entry per photo, with the player's
  path and the photo's `attribution` (author, licence, Commons page).
  `data/api/v1/players.json` gives each player's name.
- `apps/web/src/routes/guide/sound-credits.ts` and the "Music and
  sounds" section of `GuideView.svelte` show the sound credits today,
  with `soundName` and `sourceFileName`.
- The Guide is prerendered (`+page.ts`); follow it.
- Skills: `sveltekit-web`, `ts-style-guide`, `ts-testing`,
  `child-safety-privacy`.

## Acceptance criteria

- A prerendered page at `/credits`, titled "Credits and licences",
  with three sections in this order:
  - **Voices**: the voices line and each program with its licence and a
    link to its source, from `commentary.json`.
  - **Music and sounds**: each sound as the Guide shows it today.
  - **Photos**: one row per photo, sorted by player name: the player's
    name, the author, the licence and the Commons file name as a link.
- The Guide's "Music and sounds" section is replaced by one link,
  "Credits and licences", to `/credits`; the sound credit code moves to
  the new route.
- Every link to another site opens in the same tab with
  `rel="noopener noreferrer"`, and is built only from the published
  data, which the schemas already limit to `https` addresses.
- The page is read from the build's own data; it makes no request at
  run time and plays no sound.
- Headings are in order, the photo list is a list, and every link has
  readable text, not a bare address.

## Edge cases

- A photo whose player is not in `players.json`: show the player's path,
  never fail the build.
- A credit with no `changes`: no "Changes" line.
- An author with markup characters: shown as text, never as HTML.
- No commentary credit published: the Voices section says no voices are
  used, and the build still passes.

## Tests

- component: `apps/web/src/routes/credits/*.test.ts`: the three
  sections in order; a photo row shows the name, author, licence and
  link; a missing player falls back to the path; links carry the `rel`
  values; a credit with no `changes` has no "Changes" line.
- component: `apps/web/src/routes/guide/GuideView.svelte.test.ts`: the
  Guide shows the "Credits and licences" link and no sound credits.

## Out of scope

- The card backs' photo credits.
- A link from anywhere but the Guide.
- Any change to the published data.

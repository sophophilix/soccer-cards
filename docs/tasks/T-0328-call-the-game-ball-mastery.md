---
id: T-0328
title: Call the game Ball Mastery everywhere a player sees its name
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/static/manifest.webmanifest
  - apps/web/src/app.html
  - apps/web/src/routes/+layout.svelte
  - apps/web/src/routes/+page.svelte
  - apps/web/src/routes/+error.svelte
  - apps/web/src/routes/page.svelte.test.ts
  - apps/web/src/routes/guide/+page.svelte
  - apps/web/src/routes/cards/+page.svelte
  - apps/web/src/routes/credits/+page.svelte
  - apps/web/src/routes/games/+page.svelte
  - apps/web/src/routes/match/MatchView.svelte
  - apps/web/src/routes/packs/PacksView.svelte
  - apps/web/src/routes/games/pairs/PairsView.svelte
  - apps/web/src/routes/games/training/TrainingView.svelte
  - apps/web/src/routes/games/guess-the-club/GuessView.svelte
  - apps/web/src/routes/games/transfer-trail/TrailView.svelte
  - apps/web/src/routes/games/connections/ConnectionsView.svelte
  - apps/web/src/lib/install/InstallSection.svelte
  - apps/web/src/lib/cards/CardBack.svelte
  - apps/web/src/lib/cards/*.test.ts
  - apps/web/tests/home.spec.ts
  - apps/web/tests/views.spec.ts
  - apps/web/tests/install.spec.ts
  - apps/web/tests/install-hint.spec.ts
  - apps/web/tests/privacy/requests.spec.ts
dependencies:
  - T-0327
max_changed_lines: 200
status: ready
---

## Goal

The installed app, the home-screen label, the header, every tab title, the
card backs and the install text say **Ball Mastery** instead of "Soccer
Cards", as drawn in the prototype (T-0327). The tech lead chose the new
name from the kids' suggestions and asked for it everywhere a player sees
it (2026-12-14).

## Context

- `prototype/soccer-cards-prototype.html` after T-0327: the masthead and
  the card-back brand line.
- `grep -rn "Soccer Cards" apps/web/src apps/web/static apps/web/tests`
  lists every use. Each file in `paths` has at least one. The free pack's
  art splits the name in two (`['Soccer', 'Cards']` in `PacksView.svelte`),
  so that grep misses it.
- `apps/web/static/manifest.webmanifest`: `name` and `short_name` become
  "Ball Mastery". Keep `id: "/"`, so a phone that installed the old name
  updates the same app rather than adding a second one.
- `apps/web/src/app.html`: if it carries the name (for example
  `apple-mobile-web-app-title`), change it too.

## Acceptance criteria

- `grep -rn "Soccer Cards" apps/web/src apps/web/static apps/web/tests`
  finds nothing.
- The manifest's `name` and `short_name` are "Ball Mastery"; `id`,
  `start_url` and `scope` are unchanged.
- Every page title reads `<Page> · Ball Mastery`.
- The header and the card back say "Ball Mastery" and match the
  prototype's fit at 360px.
- The free pack's art (`PACK_ART.standard` in `PacksView.svelte`) reads
  "Ball" / "Mastery", as the prototype's pack does.
- The home-screen hint reads "Play it like an app: add Ball Mastery to
  your home screen." with the same link.

## Edge cases

- The header at 320px wide and with 200% text zoom: no overflow.
- The card back on the smallest card in the team grid.
- A phone that already installed "Soccer Cards": same manifest `id`.

## Tests

- end-to-end: `tests/install.spec.ts`: the manifest names "Ball Mastery"
  and keeps `id: "/"`.
- end-to-end: `tests/home.spec.ts` and `tests/views.spec.ts`: the titles
  end in "· Ball Mastery", and the free pack on `/` reads "Ball Mastery".
- component: `routes/page.svelte.test.ts` and `tests/install-hint.spec.ts`:
  the hint's link text names Ball Mastery.
- Update any other test in `paths` that quotes the old name.

## Out of scope

- The icon artwork and the install screenshots (T-0329).
- The repository name, package names, folder names, README and docs.
- The prototype file.

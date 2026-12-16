---
id: T-0346
title: Shake the stack for a Legend card on the site
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/packs/PackReveal.svelte
  - apps/web/src/routes/packs/PacksView.svelte.test.ts
  - apps/web/src/lib/ui/pack-motion.ts
dependencies: []
max_changed_lines: 120
status: ready
---

## Goal

When a Legend card is announced, the face-down stack gives a small shake
with its gold burst, as the prototype does (T-0332). T-0345 cut the shake
to stay under its size limit, and its review (#587) flagged it as a
should_fix.

## Context

- Prototype: `deckshake`, 0.6s, twice, on `.deck.legend`.
- `docs/design/brand-kit.md`, Motion table, lucky-card row: "shake 0.6s x2".
- Site: `announceDeck(box, tier)` in `apps/web/src/lib/ui/pack-motion.ts`
  builds the announcement timeline. `PackReveal.svelte` calls it. The
  stack element needs a binding passed in, as the shake moves the stack,
  not the glow.
- `PackReveal.svelte` is 360 lines. If this change would take it over
  400, stop and tell the lead rather than cut something else.

## Motion rules (every site motion task)

- Animate only `transform` and `opacity`. Nothing flashes more than three
  times a second. With `prefers-reduced-motion` nothing shakes.
- No new package and no third-party request.
- The shake ends inside the announcement's 1.8s. A tap during the shake
  flips the card and leaves the stack at rest.

## Acceptance criteria

- A Legend announcement shakes the stack a few pixels side to side, twice
  in 1.2s, and the stack ends exactly where it started.
- Rare and Icon announcements don't shake.
- Skip or a tap during the shake leaves no transform on the stack.

## Edge cases

- Reduced motion: no shake.
- A tap during the shake: the card flips and the stack settles at once.
- The last card in the pack: the stack has one card; it still shakes.

## Tests

- component: `PacksView.svelte.test.ts`: during a Legend announcement the
  stack has a transform; after a tap the stack has none.

## Out of scope

- The other tiers' effects and the timings.
- The live-region announcement (T-0347).

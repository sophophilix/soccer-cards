---
id: T-0344
title: Move the pack reveal into its own component
component: web
kind: refactor
agent: refactorer
paths:
  - apps/web/src/routes/packs/PacksView.svelte
  - apps/web/src/routes/packs/PackReveal.svelte
dependencies: []
max_changed_lines: 400
status: ready
---

## Goal

`PacksView.svelte` is at 397 of the 400 lines the lint allows, so the
next pack motion tasks (T-0342, T-0345, T-0343) have nowhere to go. The
first T-0342 build reached 474 lines and stopped (2026-12-16). Move the
reveal and summary screens into their own component, with no change in
behaviour, so those tasks build inside it.

## Context

- `apps/web/src/routes/packs/PacksView.svelte`: the `{:else if current
  !== undefined}` reveal block (chips, `.spot`, the card, Next card and
  Skip) and the `{:else}` summary block (`.grid.summary`, the cards, Add),
  with the functions and styles only they use (`show`, `buzzForBigCard`,
  the `.reveal`, `.spot` and summary styles).
- The new `PackReveal.svelte` beside it takes what it needs as props (the
  pack's cards, the player's collection counts, `shown`, and callbacks for
  next, skip, add and look at a card) and owns its styles.

## Acceptance criteria

- The reveal and the summary render from `PackReveal.svelte`;
  `PacksView.svelte` renders `<PackReveal …>` in their place.
- Behaviour, text, focus order, `aria-live` announcements and the markup
  the tests read are unchanged: every existing test passes without being
  edited.
- `PacksView.svelte` is under 300 lines.

## Edge cases

- A pack opened before a reload still goes straight to the summary.
- Focus still moves to Next card after the tear and to Add on the summary.

## Tests

None change: this is a refactor. `PacksView.svelte.test.ts`,
`PacksView.buzz.svelte.test.ts`, `tests/packs.spec.ts` and
`tests/packs-progress.spec.ts` must pass as they are.

## Out of scope

- Any motion or look change (T-0342, T-0345, T-0343).

---
id: T-0325
title: Point to the install steps from the home screen
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/+page.svelte
  - apps/web/src/routes/page.svelte.test.ts
  - apps/web/tests/install-hint.spec.ts
dependencies:
  - T-0324
max_changed_lines: 120
status: ready
---

## Goal

One quiet line under the packs on the home screen tells a first-time
visitor that the game can live on their home screen, and links to the
Guide's install section (T-0324). The tech lead chose the Guide plus this
one line.

## Context

- `apps/web/src/routes/+page.svelte`: the home page. It draws
  `PacksView`, and the line goes after it. `/packs` draws `PacksView`
  too, and gets no line.
- `apps/web/src/lib/install/install-state.svelte.ts` (T-0324): the shared
  state.
- The Guide's install section has `id="install"` (T-0324).
- The child-safety skill, "Honest mechanics": no pressure, no reward.

## Acceptance criteria

- When the state is `can-prompt` or `ios-steps`, the home page shows one
  line after the packs: "Play it like an app: add Soccer Cards to your
  home screen.", where "add Soccer Cards to your home screen" links to
  `/guide#install`.
- When the state is `installed` or `none`, the line isn't there.
- `/packs` never shows it.
- It is plain muted text with a link, not a button or a banner, and it
  doesn't move the packs or the open button.

## Edge cases

- The prerendered page shows no line, and the line appears once the
  browser knows the state, without shifting the pack (reserve no space;
  put it after the packs).
- The link works offline (the Guide is precached).

## Tests

- component: `routes/page.svelte.test.ts`: the line shows for
  `can-prompt` and `ios-steps` and not for `installed` or `none`.
- end-to-end: `tests/install-hint.spec.ts`: with a fake
  `beforeinstallprompt`, `/` shows the line and its link lands on the
  Guide's install section. `/packs` shows no line.

## Out of scope

- Any change to the Guide or its install section.
- Any other screen.

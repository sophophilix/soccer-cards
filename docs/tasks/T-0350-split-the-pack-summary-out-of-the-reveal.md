---
id: T-0350
title: Split the pack summary out of the pack reveal
component: web
kind: refactor
agent: refactorer
paths:
  - apps/web/src/routes/packs/PackReveal.svelte
  - apps/web/src/routes/packs/PackSummary.svelte
dependencies: []
max_changed_lines: 250
status: ready
---

## Goal

`apps/web/src/routes/packs/PackReveal.svelte` reaches the 400-line lint
limit once T-0347 merges, and T-0343 (the summary deal-in) needs to change
it next. Move the summary screen into its own component, so the next
motion tasks have room. Starts after T-0347 merges.

## Context

- `PackReveal.svelte`: the `{:else}` branch of the main `{#if current !==
  undefined}` block. It holds the "Your N cards" heading, `.grid.summary`
  with one `CardSlot` per card, the "Add to my collection" button (bound to
  the `addButton` prop, disabled by `isBusy`, calling `onadd`), the
  `detail` state and the `PackCardDialog` it opens.
- The styles in `PackReveal.svelte`'s `<style>` that only the summary uses
  move with it. Styles both screens use (for example `.reveal`) stay in
  `PackReveal.svelte`, or are repeated in the new file if Svelte's scoped
  styles need it.
- `refactoring` skill: behaviour stays the same and no test changes.

## Acceptance criteria

- A new `apps/web/src/routes/packs/PackSummary.svelte` renders the summary
  screen. `PackReveal.svelte` renders `<PackSummary …>` in its `{:else}`
  branch and passes `pack`, `isBusy`, `onadd` and a bound `addButton`.
- The rendered HTML, class names, test ids, focus order and text of both
  screens are unchanged. Focus still moves to "Add to my collection" when
  the summary opens.
- `PackReveal.svelte` is at 370 lines or fewer, so it has room under the
  400-line limit. T-0343 changes `PackSummary.svelte`, not the reveal. (The
  first target, 340, assumed the summary was larger than its 33 lines.)
- Every existing test passes unchanged: `PacksView.svelte.test.ts`,
  `PacksView.buzz.svelte.test.ts`, `tests/packs.spec.ts` and the a11y
  specs.

## Edge cases

- Skip from the first card: the summary opens with all cards and the
  focus lands on the add button.
- A jumbo pack (50 cards): the grid shows all 50.
- Opening a card's dialog from the summary and closing it.

## Tests

A refactor changes no test (AGENTS.md rule 10). The existing component and
end-to-end tests above are the check.

## Out of scope

- The deal-in motion (T-0343).
- Any change to the reveal screen, its motion or its text.
- `PacksView.svelte` and the dialog component.

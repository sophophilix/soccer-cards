---
id: T-0317
title: Slide between the game's screens like a native app
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/routes/+layout.svelte
  - apps/web/src/app.css
  - apps/web/src/lib/ui/view-transition.ts
  - apps/web/src/lib/ui/view-transition.test.ts
  - apps/web/tests/screen-transitions.spec.ts
dependencies:
  - T-0316
max_changed_lines: 250
status: ready
---

## Goal

Changing tabs today swaps the screen in one frame, like a web page. A
native app slides: to the right tab, the new screen comes in from the
right; to the left tab, from the left. The masthead and the tab bar stay
still.

## Context

- SvelteKit's `onNavigate` with `document.startViewTransition` (read the
  SvelteKit docs through the Svelte MCP server). Chrome on Android supports
  same-document view transitions. A browser without them just swaps.
- `apps/web/src/lib/ui/TabBar.svelte`: `VIEWS` holds the tab order.
- `apps/web/src/lib/ui/motion.ts`: `prefersStill()`. ADR 0007: GSAP runs
  the motion a player starts, but a view transition is the browser's own
  animation, driven by CSS `::view-transition-*` rules. Note this in a
  comment where the rules are.
- `docs/design/brand-kit.md`: animate only `transform` and `opacity`.

## Acceptance criteria

- `view-transition.ts` exports a pure function that takes the old and the
  new path and returns `forward`, `back` or `none` from the tab order. A
  path inside a tab (such as `/games/training`) counts as its tab. The same
  tab, or a path outside the tabs, is `none`.
- `+layout.svelte` starts a view transition in `onNavigate` only when the
  browser has `startViewTransition`, the direction isn't `none` and
  `prefersStill()` is false. It sets the direction on the root so the CSS
  can pick the slide.
- The masthead and the tab bar have their own `view-transition-name`, so
  they don't move.
- The slide takes 0.25s or less and moves only `transform` and `opacity`.
- With reduced motion, a navigation starts no view transition.

## Edge cases

- A second tap on another tab during a transition: the navigation still
  ends on the last tab tapped, with no error.
- Back and forward in history: the direction follows the tab order, not
  the history.
- A browser with no `startViewTransition`: navigation works as today.
- The first page load: no transition.

## Tests

- unit: `view-transition.test.ts`: the direction for every pair of tabs, a
  nested path, the same tab and an unknown path.
- end-to-end: `tests/screen-transitions.spec.ts`: on `phone-chromium`,
  spies on `document.startViewTransition` with `page.addInitScript`, taps
  two tabs and checks it ran with the expected direction; with
  `reducedMotion: 'reduce'`, checks it didn't run.

## Out of scope

- Transitions inside a screen (a pack opening, a card flip): GSAP already
  runs those.
- Swipe between tabs.

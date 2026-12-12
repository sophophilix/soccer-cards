---
id: T-0326
title: Word the iPhone install steps for any browser
component: web
kind: fix
agent: web-implementer
paths:
  - apps/web/src/lib/install/InstallSection.svelte
  - apps/web/src/lib/install/InstallSection.svelte.test.ts
  - apps/web/src/lib/install/install-state.test.ts
dependencies:
  - T-0324
max_changed_lines: 60
status: ready
---

## Goal

T-0324 shows iPhone and iPad players the steps to add the game to the home
screen, worded for Safari. Any browser on iOS gets those steps (T-0324
review F1), and since iOS 16.4 Chrome, Edge and Firefox on iOS can add to
the home screen from their Share menu too. So the steps should name no
browser.

## Context

- `apps/web/src/lib/install/InstallSection.svelte`: the `ios-steps`
  branch says "Tap the Share button in Safari." and "The cards you saved
  in Safari don't move to the home-screen app."
- `apps/web/src/lib/install/install-state.svelte.ts`: `isIos` matches any
  iOS browser. Leave it as it is.

## Acceptance criteria

- The steps read: "Tap the Share button." then "Choose Add to Home
  Screen." (keep the existing second step's wording if it already says
  this).
- The note reads: "The cards you saved in this browser don't move to the
  home-screen app."
- No text in the section names Safari.
- A unit test shows Chrome on iPhone (a `CriOS` user agent) gets
  `ios-steps`.

## Edge cases

- iPad reporting as `MacIntel` with touch: still `ios-steps` (already
  tested).

## Tests

- component: `InstallSection.svelte.test.ts`: the new step and note text,
  and no "Safari" anywhere in the `ios-steps` section.
- unit: `install-state.test.ts`: a `CriOS` user agent on iPhone gives
  `ios-steps`.

## Out of scope

- Detecting the browser to word the steps per browser.
- Any other state or screen.

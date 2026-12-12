---
id: T-0324
title: Tell players how to install the game, at the foot of the Guide
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/lib/install/**
  - apps/web/src/routes/+layout.svelte
  - apps/web/src/routes/guide/+page.svelte
  - apps/web/tests/install-hint.spec.ts
dependencies: []
max_changed_lines: 300
status: ready
---

## Goal

The game installs as an app (T-0314), but the only sign of that is
Chrome's own small install icon. The tech lead asked for a quiet way to
say so: a section at the foot of the Guide that a player can ignore. It
is not a pop-up, it gives no reward, and it never comes back after
install.

## Context

- `.claude/skills/child-safety-privacy/SKILL.md`, "Honest mechanics": no
  pressure to come back, no reward for an action like this, no
  notification.
- Chrome fires `beforeinstallprompt` once, early in a page load, and only
  when the site can be installed. Keep the event and call its `prompt()`
  later, from a tap. `appinstalled` fires once the game is installed.
  Safari (iPhone and iPad) has neither, and a page can't start an install
  there.
- `apps/web/src/routes/+layout.svelte`: its `onMount` runs on every page,
  so it starts listening there. The Guide may mount long after the event
  has fired.
- `apps/web/src/routes/guide/+page.svelte`: the caller. The section goes
  after the guide's content, in every state (loading, no cards, ready).
- `docs/design/brand-kit.md`: `.btn`, `.banner`, the tokens, 44px tap
  targets.
- The game runs installed when `matchMedia('(display-mode: standalone)')`
  matches, or `navigator.standalone` is true on iOS.

## Acceptance criteria

- `lib/install/install-state.svelte.ts` exports one shared state, started
  once from `+layout.svelte`. It reports one of:
  - `installed`: running standalone, or `appinstalled` has fired.
  - `can-prompt`: a `beforeinstallprompt` was caught. Its default is
    prevented, so Chrome shows no mini-infobar of its own on Android.
  - `ios-steps`: iPhone or iPad Safari, not standalone.
  - `none`: anything else.
- It exports `promptInstall()`, which calls the kept event's `prompt()`
  once, waits for `userChoice`, and drops the event either way.
- `lib/install/InstallSection.svelte` shows, by state:
  - `can-prompt`: a heading "Play it like an app", one sentence ("Add
    Soccer Cards to your home screen. It opens full screen and works with
    no internet."), and a `.btn` "Add to home screen" that calls
    `promptInstall()`.
  - `ios-steps`: the same heading and sentence, then numbered steps: tap
    Share, then "Add to Home Screen". Then one line saying the cards saved
    in Safari don't move to the home-screen app.
  - `installed` and `none`: nothing.
- The Guide shows the section after its content, with `id="install"` so a link can land on it (T-0325).
- No new storage key, no reward, no count of dismissals, nothing timed.

## Edge cases

- The event fires before any Guide visit: the section still shows the
  button when the player opens the Guide later in the same visit.
- The player cancels Chrome's dialog: the button goes away for this visit
  (the event can't be reused), and nothing is shown in its place.
- `appinstalled` fires while the Guide is open: the section goes.
- Opened from the home screen: nothing shows.
- iPad that reports itself as a Mac (`MacIntel` with touch points): counts
  as iOS.
- Reduced motion: no animation. The section has none anyway.

## Tests

- component: `lib/install/InstallSection.svelte.test.ts`: each of the
  four states draws what's listed, and the button calls `promptInstall`.
- unit: `lib/install/install-state.test.ts`, running in the browser test
  project or with stubbed globals: event caught → `can-prompt`; prompt
  used → `none`; `appinstalled` → `installed`; standalone → `installed`;
  iPhone and `MacIntel` with touch → `ios-steps`; desktop Firefox-like →
  `none`.
- end-to-end: `tests/install-hint.spec.ts` on phone-chromium: dispatch a
  fake `beforeinstallprompt` from an init script, open the Guide, see the
  button, tap it, and see the fake `prompt()` called. With
  `display-mode: standalone` emulated, see no section.

## Out of scope

- The line on the home screen (T-0325).
- Any pop-up, banner, toast, reward or reminder.
- Moving saved cards from Safari to the home-screen app.

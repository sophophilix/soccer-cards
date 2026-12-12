---
id: T-0316
title: Make the installed app fill the screen like a native game
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/src/app.html
  - apps/web/src/app.css
  - apps/web/src/routes/+layout.svelte
  - apps/web/tests/native-feel.spec.ts
dependencies:
  - T-0314
max_changed_lines: 200
status: ready
---

## Goal

In the installed app on a Pixel, the pitch runs under the status bar and
the gesture bar like a native game. Dragging past the top doesn't reload
the page, nothing bounces at the edges, a tap doesn't flash a grey box, and
a long press on a card doesn't open the browser's image menu.

## Context

- `docs/design/brand-kit.md`: the pitch background and its stripes are
  `bg` and `stripe`. Tap targets stay 44px or more.
- `apps/web/src/routes/+layout.svelte`: `.page` holds the masthead, the
  tab bar and the view.
- Chrome on Android draws edge to edge when the viewport has
  `viewport-fit=cover` (Chrome 135 and later). Content then needs the
  `env(safe-area-inset-*)` padding so the masthead isn't under the status
  bar and the tab bar isn't under the gesture bar.

## Acceptance criteria

- The viewport meta adds `viewport-fit=cover` and
  `interactive-widget=resizes-content`, and keeps `width=device-width,
initial-scale=1`. It never disables zoom.
- The page pads by the four safe-area insets, so the masthead and the tab
  bar sit inside them. The pitch background fills the area outside them.
- `html` and `body` set `overscroll-behavior: none`.
- Buttons, links and cards set `touch-action: manipulation` and a
  transparent `-webkit-tap-highlight-color`.
- Card art and the pack set `user-select: none` and
  `-webkit-touch-callout: none`. Sentences elsewhere stay selectable.
- Every tap target is still 44px or more (the existing tap-target test
  still passes).

## Edge cases

- A desktop browser with no insets: the layout is the same as today.
- Landscape on a phone: side insets pad the content and nothing is cut off.
- The on-screen keyboard (the club guess game): the view resizes and the
  input stays visible.

## Tests

- end-to-end `@engines`: `tests/native-feel.spec.ts`: reads the viewport
  meta, reads the computed `overscroll-behavior`, `touch-action` and
  `user-select` on a button, a card and a sentence, and checks the page's
  padding uses the safe-area insets.

## Out of scope

- Screen transitions (T-0317).
- Any change to the prototype.
- Hiding the system bars (`display: fullscreen`): the status bar shows the
  time and battery, which a child's parent may want.

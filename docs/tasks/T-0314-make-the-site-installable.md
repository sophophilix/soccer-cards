---
id: T-0314
title: Make the site installable with its own app icon
component: web
kind: feature
agent: web-implementer
paths:
  - apps/web/static/manifest.webmanifest
  - apps/web/static/icons/**
  - apps/web/scripts/render-icons.ts
  - apps/web/tsconfig.json
  - apps/web/src/app.html
  - apps/web/tests/install.spec.ts
dependencies: []
max_changed_lines: 320
status: ready
---

## Goal

Chrome on Android offers "Install app" for Soccer Cards. The installed game
opens in its own portrait window with the game's own icon, a pitch-green
splash screen and no browser bar. The tech lead tests on a Pixel 10, so
Chrome on Android (a WebAPK install) is the main target.

The site has no icon of any kind yet, not even a favicon. "Icon" in the game
is a card tier, not artwork. This task draws the app icon from the brand kit.

## Context

- `docs/design/brand-kit.md`: the idea (a mown pitch with cards on it, the
  red card is the action, the yellow card is what you've won), the colour
  tokens and the press shadow.
- `prototype/soccer-cards-prototype.html`: the pack (`.pack`) and the card
  art, for the tilt, the thick `card-ink` outline and the offset shadow.
- `apps/web/src/app.html`: the page shell. `apps/web/static/_headers`: the
  CSP already allows a same-origin manifest through `default-src 'self'`.
- AGENTS.md rule 8: no club crest, league logo or card maker design. The
  icon is our own drawing.

### The icon

One SVG source, `static/icons/icon.svg`, drawn on a 512 grid:

- Background: the dark pitch `#0c1914`, with three or four mown stripes in
  `#10211a`, filling the whole square (Android crops it to its own shape).
- In the middle: a playing card in `booking` yellow `#ffc93c`, tilted about
  -8°, with a thick `card-ink` `#0e1512` outline and a solid offset shadow
  in `card-ink` like `shadow-press`. On the card, a simple football drawn
  in `card-ink` and white.
- Behind it: a second card in `accent` red `#e03317`, tilted about +10°, as
  if the yellow card was just drawn from a hand.
- Everything that matters sits inside the central circle of 80% diameter,
  so the maskable crop never cuts it.
- No text. It must read at 48px.

A second SVG, `icon-monochrome.svg`: the two card shapes and the ball as one
solid colour on a transparent background, for Android's themed icons.

`scripts/render-icons.ts` renders the SVGs to PNG with the Playwright
Chromium the repo already has (no new package): `icon-192.png`,
`icon-512.png`, `icon-maskable-512.png`, `icon-monochrome-512.png`,
`apple-touch-icon-180.png` and `favicon-32.png`. Commit the PNGs. Say in a
comment at the top how to run it again. Add `scripts` to the `include`
list in `apps/web/tsconfig.json`, so the script is type-checked and
linted (T-0319's screenshot script uses the same folder).

### The manifest

`static/manifest.webmanifest`: `id: "/"`, `name: "Soccer Cards"`,
`short_name: "Soccer Cards"`, a one-line `description`, `start_url: "/"`,
`scope: "/"`, `display: "standalone"`, `orientation: "portrait"`,
`theme_color` and `background_color` set to the dark pitch `#0c1914`,
`lang: "en"`, `categories: ["games", "kids"]`, and the icons with the right
`purpose` (`any`, `maskable`, `monochrome`).

`app.html` links the manifest, the favicon and the Apple touch icon, and
sets `<meta name="theme-color">` for light (`#e7f0ea`) and dark
(`#0c1914`) through `media`.

## Acceptance criteria

- The preview serves `/manifest.webmanifest` with a manifest content type,
  and it parses as JSON with the fields above.
- Every icon the manifest names is served, is a PNG, and has the size it
  claims.
- Every page links the manifest, the favicon and the Apple touch icon.
- Chrome reports the page installable: the manifest has a 192 and a 512
  `any` icon, a maskable icon, `display: standalone` and a `start_url`
  inside `scope`.
- The icon's drawing stays inside the 80% safe circle (check the rendered
  maskable PNG: its corners outside the circle are the pitch colour only).
- No request goes to another host (the privacy tests still pass).

## Edge cases

- An icon path in the manifest that doesn't exist: the test fails.
- The manifest declares a size the PNG doesn't have: the test fails.
- Dark and light theme: the theme-color meta follows the colour scheme.

## Tests

- end-to-end: `tests/install.spec.ts`: fetches the manifest, checks its
  fields, fetches each icon and reads the PNG width and height from its
  header, checks the safe-zone corners of the maskable icon, and checks the
  link tags on `/` and one other page.

## Out of scope

- The service worker and offline play (T-0315).
- Manifest `shortcuts` and `screenshots` (T-0319).
- Edge-to-edge layout and `viewport-fit` (T-0316).
- Any install prompt or banner of our own. The browser's own menu is
  enough, and the game never nags a child to install.
- iOS saved-progress hand-over between Safari and the home-screen app.

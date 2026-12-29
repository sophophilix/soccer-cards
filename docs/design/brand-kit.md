# Ball Mastery brand kit and design guide

> Status: In review
> Created: 2026-11-21T11:28:06Z
> Last reviewed: 2026-11-21T11:28:06Z
> Next review: Not scheduled

This guide is for anyone who builds or changes a screen. Every value here lives in one place in code, and a component uses the token, never the raw value.

| What                                                                      | Where in code                                                      |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Colours, fonts, type scale, tracking, radius, shadow, easing, loops       | `apps/web/src/app.css` (`:root` and `@theme`)                      |
| Shared components (button, chip, badge, grids, pack, board, modal, toast) | `apps/web/src/lib/ui/controls.css`, in Tailwind's components layer |
| Motion a player starts (tear, arrival, flip, tilt, pop)                   | `apps/web/src/lib/ui/motion.ts` (GSAP)                             |
| Card art (front, back, foil, frames)                                      | `apps/web/src/lib/cards/*.svelte`, scoped CSS on the same tokens   |
| The approved look                                                         | `prototype/soccer-cards-prototype.html`                            |

ADR 0007 records why the site uses Tailwind CSS v4 and GSAP.

## The idea

The site is a mown football pitch with cards on it. Two match-day colours carry the meaning: the red card is the action you take, and the yellow card is what you've won or chosen. Type is loud and condensed, like a sticker album.

## Colour

Each colour is a CSS variable that dark mode swaps, and a Tailwind colour with the same name (`bg-surface`, `text-fg`, `border-line`).

| Token                     | Light                             | Dark                  | Use                                                |
| ------------------------- | --------------------------------- | --------------------- | -------------------------------------------------- |
| `bg`                      | `#e7f0ea`                         | `#0c1914`             | The pitch                                          |
| `stripe`                  | `#dde9e1`                         | `#10211a`             | The pitch's mown stripes                           |
| `surface`                 | `#ffffff`                         | `#162a21`             | Panels, buttons, empty states                      |
| `fg`                      | `#10231c`                         | `#eaf4ee`             | Text, outlines, button shadows                     |
| `muted`                   | `#4f6a60`                         | `#93aea2`             | Secondary text and section labels                  |
| `line`                    | `#c4d6cb`                         | `#29443a`             | Dashed borders and dividers                        |
| `accent` / `accent-ink`   | `#e03317` / white                 | `#ff5a3c` / `#1a0703` | The red card: the main action, goals, "New!"       |
| `booking` / `booking-ink` | `#ffc93c` / `#1b1503`             | same                  | The yellow card: chosen, won, the division, Legend |
| `focus`                   | `#3586ff`                         | `#3d8bff`             | The focus ring only                                |
| `att` / `def` / `ctrl`    | `#ff5a3c` / `#3d8bff` / `#2fcb7a` | same                  | The three card stats, and the green "picked" tick  |
| `card-ink` / `card-paper` | `#0e1512` / white                 | same                  | Inside the card art and the score board            |

The red and the light-mode blue are darker than the prototype's, so text on them meets WCAG 2.2 AA.

## Type

Three families, all served from the site's own origin through `@fontsource`.

| Family                       | Token          | Use                                                  |
| ---------------------------- | -------------- | ---------------------------------------------------- |
| Bowlby One                   | `font-display` | The game name, headings, player names, the pack name |
| Saira Condensed, 600 and 800 | `font-data`    | Buttons, tabs, chips, labels, numbers                |
| Figtree, 400 to 700          | `font-body`    | Sentences                                            |

The type scale grows with the screen between a phone and a laptop:

| Token                               | Size                      | Use                                 |
| ----------------------------------- | ------------------------- | ----------------------------------- |
| `text-masthead`                     | `clamp(24px, 6vw, 36px)`  | "Ball Mastery"                      |
| `text-heading`                      | `clamp(20px, 5vw, 26px)`  | A view's title and section headings |
| `text-result`                       | `clamp(28px, 8vw, 44px)`  | "You win!"                          |
| `text-score`                        | `clamp(34px, 10vw, 52px)` | The score, italic                   |
| `text-button` / `text-button-small` | 17px / 15px               | Buttons                             |
| `text-tab`                          | 16px                      | Tabs                                |
| `text-label`                        | 15px                      | Chips, `h3` and labels, in capitals |
| `text-body`                         | 16px, line height 1.5     | Sentences                           |

Labels and buttons are uppercase with wide letter spacing: `tracking-button` (0.08em), `tracking-label` (0.12em), `tracking-heading` (0.14em).

## Shape and depth

| Token           | Value             | Use                                                        |
| --------------- | ----------------- | ---------------------------------------------------------- |
| `radius-pill`   | 999px             | Buttons, tabs, coins, toasts                               |
| `radius-panel`  | 14px              | Empty states, the score board                              |
| `radius-banner` | 10px              | Banners                                                    |
| `radius-chip`   | 4px               | Chips                                                      |
| `shadow-press`  | `0 3px 0` in `fg` | A button sits on its shadow and drops onto it when pressed |

Cards are sized from their own width with container units, so one card component draws every size. Their corners are `5cqw`.

## Components

Use these classes from `controls.css`, and Tailwind utilities for layout around them.

- **Buttons:** `.btn`, `.btn.primary` for the one main action, `.btn.small`. A toggle uses `aria-pressed` and turns yellow when on.
- **Chips:** `.chip`, `.chip.new` (red, tilted), `.chip.legend` (yellow), `.chip.icon` (prism).
- **Small cards:** `CardSlot.svelte` inside `.grid` (with `cols-3`, `cols-5` or `cols-7`), `.grid.deck` (fills the row), or `.grid.summary`. Badges: `.badge.count`, `.badge.star`, `.badge.tick`.
- **Big card:** `BigCard.svelte`, with a back to flip and `arrive` for a new card.
- **Panels:** `.empty`, `.banner`, `.meter`, `.missing`.
- **Match:** `.board`, `.lines` and `.line`, `.log` (`li.goal` for goals), `.pens`, `.result`, `.teams`.
- **Overlays:** `.modal` with `.sheetbox`, and `.toast`.
- **Tabs:** five, in this order: Shop (the packs and jumbos, with a muted "More packs coming" row), Cards, Play, Me and Guide. Play is a menu of `.gamebtn` buttons: Match, Training, Pairs, Transfer Trail, Connections and Guess the Club. Each screen has "Back to Play". Match keeps Play lit. Me holds a player silhouette in the kit colours, "Your player is coming soon" and an empty cabinet of three shelves, with no field a child types in.
- **Tab bar on a phone (up to 767px wide):** fixed to the bottom of the screen, full width, with the bottom safe area added to its padding. Each tab is 56px tall, with a 24px outline icon above a short label in `font-data`. The active tab has the filled pill and an underline, so colour is not the only signal. At 340px wide and below the labels drop to the icon and stay as the accessible name. From 768px the bar is the pill row at the top and the icons are hidden.
- **Tab icons:** 24px, 2.2px round stroke, `currentColor`. Shop is a bag, Cards a card with a second behind it, Play a circle with a triangle, Me a head and shoulders, Guide an open book.

Don't name a shared class after a Tailwind utility. A class called `fixed`, `hidden`, `block` or `static` gets that utility's style too.

## Motion

On the site, GSAP runs every animation a player starts, through `lib/ui/motion.ts`. CSS runs the loops that play on their own and the press on `.btn`. The prototype builds the same motion with Web Animations, in the functions named in the table, and a few keyframes for the pack.

| Moment                                                          | Where                                           | Timing                                                                                      |
| --------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Holding a pack shakes it harder                                 | `chargePack`, `relaxPack`                       | 0.5s `ease-in`; letting go eases back in 0.35s, `springOut`                                 |
| Pack tear: shake to 8deg and 1.08x, glow at the seam, the strip flies up and aside spinning, the body drops | `.pack.tearing` (CSS `shake`, `seam`, `rip`, `drop`) | 0.6s `ease-in` shake and glow, strip 0.6s `ease-out` from 0.6s, 0.4s `ease-in` drop from 1.05s |
| The cards still to flip wait as a splayed stack of up to four face-down cards, one fewer per tap | `.deck` (CSS) | Still |
| Before a lucky card, the face-up card leaves and the face-down card sits alone about 0.8s: Rare ring pulses twice, Legend gold burst with a small shake, Icon prism burst with turning rays. The effect stays behind through the flip | `nextCard`, `.deck.rare`, `.deck.legend`, `.deck.icon` (CSS) | Hold 1.1s, 1.2s, 1.3s from the tap; ring 0.55s x2, shake 0.6s x2, rays and glows turn and fade out by 1.8s, `linear`; bursts `easeOut` |
| A tap sends the face-up card to the side and flips the next in  | `showReveal`                                    | Out 0.32s, `easeIn`; flip in 0.42s, `springOut`                                             |
| The summary deals its cards into the grid                       | `dealIn`                                        | 0.38s each, 0.04s apart, first 20, `springOut`                                              |
| Tilt toward the pointer, glare follows                          | `bigCard` (pointer handlers)                    | Follows in 0.08s, `linear`; settles in 0.55s, `cubic-bezier(.3, 1.3, .5, 1)`                |
| Foil sheen on a still big card                                  | `sheen` (CSS)                                   | 5s, `ease-in-out`, back and forth                                                           |
| Cards wobble while trading                                      | `wiggle` (CSS)                                  | 0.32s, `ease-in-out`                                                                        |
| A button presses down its full edge and springs back            | `.btn` (CSS press), `releaseButton`             | Press at once, spring back 0.35s, `easeOut`                                                 |
| The tab pill springs to the tapped tab and squashes as it lands | `placePill`                                     | 0.48s, `springOut`                                                                          |
| Views swipe the full width, the old one out the other way       | `slideView`                                     | 0.35s, `settle` in and out                                                                  |
| Cards, tiles and list items pop in from 0.8x and 20px lower     | `staggerIn`                                     | 0.42s each, 0.06s apart, first 12, `springOut`                                              |
| Each changed coin digit rolls, the pill pops to 1.25x           | `setCoins`                                      | Roll 0.32s, 0.05s apart, `easeIn` out and `springOut` in; pop 0.42s, `springOut`            |
| A ring of eight sparks flies out when coins are won             | `sparkRing`                                     | 0.65s, `easeOut`                                                                            |
| A short buzz answers a main action                              | `buzz`                                          | 30ms, 40-60-80ms on a win, no easing, Guide switch                                          |

The prototype names its easings in `EASE`: `springOut` is `cubic-bezier(.34, 1.7, .5, 1)`, `settle` is `cubic-bezier(.2, 1.15, .4, 1)`, `easeOut` is `cubic-bezier(.2, .9, .3, 1)` and `easeIn` is `cubic-bezier(.5, 0, .9, .5)`. On the site, `springOut` is `back.out(1.7)`.

A new press, tap or coin change replaces the motion still running, so fast taps never queue. The buzz needs `navigator.vibrate`, so the switch shows only where it exists, and it is on by default.

With reduced motion, every animation finishes at once, the tilt stays still and every CSS loop stops. Each tap then shows the next card, with no shake, burst or fan movement.

Animate only `transform` and `opacity`. Nothing flashes more than three times a second. Every reveal has a skip: a pack opening has "Skip to all cards" at any point.

### Buttons

Every `.btn` has a solid bottom edge, 6px deep (5px on `small`), in a darker shade of its own colour. A press moves the button down by the full edge and the edge disappears. Letting go springs it up past its rest place and settles it. With reduced motion the press still moves down and the spring is skipped.

## App icon

The icon is a ball in motion, drawn once on a 512 grid. The prototype's "App icon" panel shows it at 192, 48 and 32 pixels, in a circle and a rounded square, and in one colour.

- Background: the dark pitch `#0c1914` with mown stripes in `#10211a`, full bleed, because Android crops it to its own shape.
- One bold football, about 55% of the width: white, with `card-ink` panels, a thick `card-ink` outline and a solid offset shadow like `shadow-press`.
- Speed streaks trail down-left behind it, in `booking` and `ctrl`, with rounded ends. The ball reads as moving up and to the right.
- Everything that matters sits inside the central circle of 80% diameter.
- No text, and no crest, logo or badge. It must read at 32 pixels.
- The one-colour version draws the ball outline, panels and streaks as one solid colour on a transparent background, for Android themed icons.

## Rules the look must keep

- The page's security policy refuses style attributes. Set a value through a class, or through `element.style.setProperty` in an attachment. GSAP already works that way.
- The site requests nothing from another host, fonts included.
- Every control is a real button or link with a name, at least 44px across (`--tap-target-min`).
- Text meets AA contrast in both themes. Check a new colour pair before you use it.

## Review history

| Reviewed at          | Decision | Notes                                                     |
| -------------------- | -------- | --------------------------------------------------------- |
| 2026-11-21T11:28:06Z | Drafted  | First version, from the prototype and the tokens in code. |

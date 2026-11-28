# ADR 0014: A live five-a-side match

> Status: Accepted
> Created: 2026-11-28T20:38:26Z
> Last reviewed: 2026-11-28T20:43:37Z
> Next review: Not scheduled

## Review guide

Decision requested: add a second match, played live, where the child moves
a player, passes and shoots, with the rules below.

Check these points:

- [ ] D3: the controls on a keyboard and on a touch screen.
- [ ] D4: how a card's ratings change what its player does.
- [ ] D6: what happens when a match ends level.
- [ ] D7: the pay, which reuses the match table by division.
- [ ] D8: the slow speed, pause and the text commentary for accessibility.

Respond with `approve`, `approve with follow-up: <action>` or
`request changes: <specific issue>`.

## Summary

The tech lead said on 2026-11-28 that the match "is not that interactive"
and asked for a game where a child can "make passes, kick a goal, and be
able to manoeuvre the players". They chose, the same day:

- a live five-a-side match, seen from above, against a computer team
- placed beside the current match, which stays as it is
- 2 minutes long, in two halves of 1 minute

This record sets the rest: controls, how cards matter, the computer team,
the pay, accessibility and how it is built.

## Context

- The current match (ADR 0003) works out the result from the cards. The
  child watches moments and takes penalties. It stays, and stays the
  accessible way to play a match.
- A card has `overall`, `attack`, `defence` and `control`, from 1 to 99,
  and a position (`packages/game/src/cards.ts`).
- ADR 0013 (proposed) adds five-a-side national matches. A live match uses
  the same team shape: one goalkeeper and four outfield players.
- ADR 0003 D5: no timer that pressures a child, no streak, nothing that
  punishes stopping. ADR 0010 D1: one economy table.
- AGENTS.md rule 7: nothing is sent to another host, nothing personal is
  stored. Rule 9: a new package is a decision.

## Decisions

**D1. The match.** Five a side on a small pitch seen from above. The pitch
has walls, as indoor football does, so the ball bounces back and never goes
out. There is no offside, no foul and no card. After a goal the side that
let it in kicks off. Each half lasts 1 minute of play. The clock stops while
the game is paused.

**D2. The teams.** The child picks 5 cards they own, one a goalkeeper, with
the line-up picker the match uses. If they own no goalkeeper, the outfield
card with the best `defence` goes in goal. The computer's side comes from
the chosen division, by the rule the current match uses, cut to the best
goalkeeper and four best outfield players.

**D3. Controls.** The child controls one player at a time, shown with a
ring. Their team's other players move by themselves.

| Action        | Keyboard           | Touch screen                |
| ------------- | ------------------ | --------------------------- |
| Move          | Arrow keys or WASD | A joystick on the left      |
| Pass          | Space              | A Pass button on the right  |
| Shoot         | Enter or X         | A Shoot button on the right |
| Switch player | Shift or Q         | A Switch button             |
| Pause         | Escape or P        | A Pause button              |

A pass goes to the teammate nearest the direction the player faces. A shot
goes towards the goal, aimed by that direction. When the other side has the
ball, control moves to the child's player nearest the ball, and moving into
the ball carrier tries a tackle.

**D4. How cards matter.** A card's ratings shape its player, inside narrow
bounds so the child's skill matters more than the cards:

- `overall` sets running speed, from 90% to 110% of a base speed.
- `control` sets pass accuracy and how close the ball stays when running.
- `attack` sets shot power and accuracy.
- `defence` sets how often a tackle wins the ball.
- A goalkeeper's `overall` sets how far they reach for a save.

Each player shows the card's surname, so the child sees who has the ball.

**D5. The computer team.** It plays by simple rules: chase a loose ball,
pass forward when marked, shoot when near the goal, keep shape when the
child has the ball. A higher division plays faster and makes fewer
mistakes. The rules are the same for both sides, and the computer never
sees anything the child can't.

**D6. A level match.** A match level at full time goes to the existing
penalty shoot-out (`packages/game/src/penalties.ts`), so every match has a
winner, as the current match does.

**D7. Pay.** A win pays the same coins as a current match win in that
division: 4, 5, 6, 8 or 10. A loss pays nothing and takes nothing. No new
row goes in the economy table, so `ECONOMY_VERSION` doesn't change. A
child may stop at any time, and stopping costs nothing.

**D8. Accessibility.** The live match needs quick reactions, so:

- Speed has two settings, Slow and Normal. Slow is 60% speed, and it is
  the first setting a child sees. The choice is kept on the device.
- The game pauses on Escape, the Pause button, and when the page is hidden.
- A text line under the pitch says the score and each event, such as
  "Kerr passes to Fowler", in an `aria-live` region.
- With reduced motion set, the pitch never shakes or zooms, and goals show
  a still banner.
- The current match stays beside it, for a child who can't play a live
  game.

**D9. How it is built.** No new package. The game rules run as a pure,
fixed-step simulation in `packages/game`, with seeded random numbers, so a
test can replay a match exactly. The web app draws it on a 2D canvas and
turns keys and touches into inputs. Nothing leaves the device. Only the
coins and the speed setting are kept.

**D10. Prototype first.** The pitch, the controls and the result screen are
drawn in the prototype and approved before they are built (ADR 0010 D7).
The match picker shows two choices: "Card match" (today's) and "Live
match".

## Consequences

- Build order, each a small brief under 400 lines with its tests:
  1. Pitch, ball and player movement with walls and goals.
  2. Passing, shooting, tackling and saves, with the card ratings.
  3. The computer team's rules, by division.
  4. The match clock, halves, kick-offs and the penalty shoot-out.
  5. Drawing the pitch on a canvas.
  6. Keyboard and touch controls, pause and speed.
  7. The text commentary and the reduced-motion version.
  8. The match picker, line-up and pay on the Match tab.
- An end-to-end test plays a short seeded match with the keyboard.
- A canvas has no text a screen reader can read. D8's commentary and the
  current match cover that.
- A canvas game is harder to keep fast on old phones. The rules step runs
  at a fixed rate, and drawing skips frames when the phone is slow.

## Alternatives considered

- **Turn-based tactics.** Drag to aim a pass, then the computer moves. Easier
  on phones and for accessibility, but the tech lead wanted live play.
- **Skill drills.** Penalties, free kicks and passing drills. Smaller, and
  they match ADR 0010 D8's training sessions, but not a match.
- **A game engine package, such as Phaser.** Faster to start, but about
  1 MB and a new dependency for a small pitch with ten players. A
  hand-written canvas is enough.
- **Replacing the current match.** The tech lead chose to keep it.

## Review history

| Reviewed at          | Decision | Notes                                       |
| -------------------- | -------- | ------------------------------------------- |
| 2026-11-28T20:38:26Z | Drafted  | From the tech lead's answers of 2026-11-28. |
| 2026-11-28T20:43:37Z | Accepted | Approved by the tech lead in the main session: "approved ADR 0014 and 0015". |

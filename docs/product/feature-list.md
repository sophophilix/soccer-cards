# Soccer Cards feature list

> Status: In review
> Created: 2026-11-28T05:10:40Z
> Last reviewed: 2026-12-30T09:00:00Z
> Next review: Not scheduled

This is the one list of what Soccer Cards does, what is decided but not
built, and what is proposed. The lead keeps it current after each feature
merges. A feature moves into "Decided" only when the tech lead approves it,
in this file or in a decision record.

## Review guide

Decision requested: approve this list as the feature backlog, and answer the
open questions in "Proposed by the tech lead".

Check these points:

- [ ] "Built" matches what you see on the live site.
- [ ] "Decided, not built" is in the order you want.
- [ ] The questions under each proposal are the right ones.

Respond with one of:

- `approve`
- `approve with follow-up: <action>`
- `request changes: <specific issue>`

## Built

Every view and game in the approved prototype
(`prototype/soccer-cards-prototype.html`) is on
<https://soccercards.dsantmaj.com>. Guess the Club and Pairs were deployed on
2026-11-28. The 144-player set and the pack country limit were deployed the
same day.

| Area                  | What a child does                                                                                                                     | Notes                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Packs                 | Buys a pack (5 coins) or a jumbo (20) and opens it                                                                                    | Odds by tier: Base, Rare, Legend, Icon                                |
| Cards                 | Browses the collection, opens a card large, flips it, trades duplicates                                                               | Card back shows club and country goals                                |
| Match                 | Picks a team, plays moments and penalties, wins coins by division                                                                     |                                                                       |
| Games: Pairs          | Turns cards to find matching players, on 6, 8 or 10 pair boards                                                                       | 3 to 5 coins, plus 1 for few turns                                    |
| Games: Transfer Trail | Puts a player's clubs in the order they joined them                                                                                   |                                                                       |
| Games: Connections    | Names a club two players both played for                                                                                              |                                                                       |
| Games: Guess the Club | Picks the club hidden in a player's career                                                                                            | 1 coin per right answer, 2 for finishing                              |
| Guide                 | Reads how the game works                                                                                                              |                                                                       |
| Match: Live           | Moves one player, passes, shoots and tackles in a live five-a-side match                                                              | ADR 0014; 2 minutes, two halves; beside the card match                |
| Sound and commentary  | Hears music, crowd sounds and recorded lines in matches and games                                                                     | ADR 0015; mute button always visible                                  |
| Training              | Trains a favourite card at juggling, shooting, goalkeeping and dribbling; its bar fills, its level rises and its ratings gain a bonus | Opens from the Games menu for now; moves under Play with the new tabs |
| Offline play          | Plays after the first visit with no connection                                                                                        | T-0315, T-0321; photos and sounds cached on the device                |
| Install               | Adds the game to the home screen from the Guide or from home                                                                          | T-0314 to T-0326; works offline once installed                        |
| Player data           | 292 players with licensed photos and credits                                                                                          | Static API, `data/api/v1/`                                            |
| Pack mix              | Opens packs with at most 3 cards from one country (15 in a jumbo)                                                                     | T-0208, T-0209                                                        |

### Fixes in progress (prototype parity)

- Done and deployed on 2026-11-28: Games menu text alignment (T-0201),
  Guess the Club revealed row contrast in dark mode (T-0202), and an
  accessibility scan for every game screen (T-0197).
- A screen-by-screen comparison with the prototype. Known items:
  - The prototype's goalkeeper card back shows clean sheets and caps. The
    site shows goals, and the data has no clean sheets or caps yet.
  - The Pairs and Connections wording differs from the prototype.

## Decided, not built

These come from accepted decision records. ADR 0010 D7 and D9 say the
prototype is redrawn and approved before each one is built. Card levels,
the juggling, shooting, goalkeeping and dribbling sessions are built and
live in the Games menu; they move under Play with the new tabs in row 1.

| Order | Feature                                | Source      | What a child does                                                                          |
| ----- | -------------------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| 1     | New tabs: Shop, Cards, Play, Me, Guide | ADR 0010 D7 | Finds games, training and the character under Play and Me                                  |
| 2     | Shop with odds shown                   | ADR 0010 D2 | Buys packs, jumbos, team packs, special editions and clothes                               |
| 3     | Team packs                             | ADR 0010 D4 | Buys 10 cards of one club's current players, for 10 coins                                  |
| 4     | Training points from duplicates        | ADR 0010 D3 | Gives a duplicate card to a card as training points instead of trading it                  |
| 5     | Headers and basic skills sessions      | ADR 0010 D8 | Headers and basic skills join the training ground                                          |
| 6     | My player                              | ADR 0010 D6 | Builds a drawn character and buys clothes for it                                           |
| 7     | Special editions                       | ADR 0010 D5 | Earns or buys a gold-foil second card of a real player                                     |
| Any   | Larger player set                      | ADR 0008 D6 | Waves: top five European leagues, then other leagues and national teams, then the A-League |

The player API in ADR 0008 has started: `GET /api/v2/players/{player}`
answers from the database (T-0136). The site still reads the 292-player
static files.

ADR 0009 is still in review. It proposes a career journey with search,
club pages and a world atlas, then leagues and cups.

## Proposed by the tech lead

From the tech lead's note in `docs/product/Product-direction.md`
(2026-11-24):

> There are only 64 players currently on the main website and all players
> are mostly australian. we need to plan the packs in such a way that we
> get a mix of players such that its not just all australia or one
> conuntry

The data agrees. Of 64 players, 19 play for Australia, 11 for England, 6 for
France and 5 for Germany. Argentina and Croatia have one each.

### P1. A mix of countries in every pack

**Built.** Wave 1 shipped: 292 players (T-0203 to T-0207), and the pack
country limit is live (T-0208, T-0209).

More players come from the ADR 0008 D6 waves. A pack rule could also limit
how many cards from one country a pack holds.

Questions for the tech lead:

1. Do we start wave 1 (the top five European leagues) now? How many
   players should the site hold after it?
2. Should a pack limit cards from one country, for example at most 3 of 8?
   Or is a bigger, balanced set enough?

Decided by the tech lead on 2026-11-28:

- Start wave 1 now with about 200 players, in five batches of 40, one per
  league (T-0203 to T-0207).
- A standard pack holds at most 3 cards from one national team, and a
  jumbo pack scales that to 15 of 50 (T-0208, T-0209).

### P2. Build a national team and play other countries

A child collects players of one country, such as Australia, and plays that
team against another, such as Argentina.

Questions for the tech lead:

1. What makes a team complete: 11 players, or a smaller squad such as 5,
   with at least one goalkeeper?
2. Does the opposing country play as a computer team made from the full
   player set?
3. Does a national team match pay coins by the same table as a match win?

Decided by the tech lead on 2026-11-28: a national team is complete with 5
cards of one country, one of them a goalkeeper. The opponent is a computer
team picked from that country's players. Questions 2 and 3 go into the
decision record.

### P3. Seasonal squads for leagues and cups

While the Premier League, a European competition or another league is on,
a child scouts and trades cards to build that league's or club's squad.
Completing a squad unlocks a reward.

Questions for the tech lead:

1. Is "complete" a fixed list of named players (a, b and c), or any players
   from that club or league?
2. What does a complete squad earn: coins, a special edition (ADR 0010 D5),
   or a trophy?
3. ADR 0010 D5 says nothing in the shop is sold against a clock. Can a
   squad challenge be tied to a real season's dates, or does it stay open
   all year?
4. ADR 0010 D10 bans trademarked competition names. Do we use names such as
   "English top league" and "European Club Cup"?

Decided by the tech lead on 2026-11-28: any N players from the club or
league complete a squad, and the challenge stays open all year, with no
deadline. Questions 2 and 4 go into the decision record.

P2 and P3 change the match rules, so they need a decision record (ADR 0009
D1 item 4). ADR 0013 (pull request #351) proposes the rest of both and waits
for the tech lead.

### P4. A live match the child plays

**Built.** ADR 0014 is accepted and the live match is on the site, beside
the card match.

The tech lead said on 2026-11-28 that the match "is not that interactive"
and asked for a game where a child can "make passes, kick a goal, and be
able to manoeuvre the players".

Decided by the tech lead on 2026-11-28:

- A live five-a-side match seen from above, against a computer team. The
  child moves one player, passes, shoots, tackles and switches player.
- It sits beside the current match, which stays as it is.
- A match lasts 2 minutes, in two halves of 1 minute.

ADR 0014 (pull request #357) proposes the rest: controls, how card ratings
shape each player, the computer team, a penalty shoot-out for a draw, pay,
and a Slow speed for accessibility. It waits for the tech lead. The screen
is drawn in the prototype before it is built.

### P5. Music, sound and commentary

**Built.** ADR 0015 is accepted and the music, sounds and commentary are
on the site.

Children asked for background music "like how they have in FIFA", and for
commentary.

Decided by the tech lead on 2026-11-28:

- Music and crowd sounds play during matches and games only. Menus, packs,
  cards and the guide stay quiet.
- Sound starts on the child's first tap, with a mute button always visible
  and remembered on the device.
- Commentary is recorded lines such as "GOAL!" and "What a save!", plus
  crowd and whistle. Player names appear in on-screen text only.

ADR 0015 (pull request #358) proposes the rest: licensed sources with
credits, the list of lines, a 2 MB size limit and accessibility. It waits
for the tech lead. Licensed chart music, as in commercial games, is not
possible.

### P6. Buy several packs, and sell duplicate cards

Another child asked, on 2026-11-28, to "buy multiple packs" at once, and to
"sell cards in case of dupes".

What the site does today:

- A child buys one pack and opens it before buying the next. The saved
  state holds one unopened pack at most.
- A duplicate can be traded for a different card of the same tier. It can't
  be sold for coins.

Questions for the tech lead:

1. Buying several packs: a "Buy 3" button that opens them one after
   another, or a stack of unopened packs the child opens when they like?
   How many at most?
2. Selling: what does a duplicate sell for? The price must keep a bought
   pack worth less when sold than it cost, or a child could buy and sell
   packs for ever and never play. A standard pack is 10 cards for 5 coins,
   and a jumbo is 50 cards for 20, so 0.4 coins a card. The lead suggests:
   10 Base duplicates for 1 coin, 3 Rare for 1, a Legend for 1 and an Icon
   for 3. A jumbo of duplicates then sells for about 9 coins.
3. Can a child sell the last copy of a card, or only a duplicate? The lead
   suggests duplicates only, and never a favourite (as trading does).

Selling and buying in bulk change the economy table, so they need a
decision record after the answers (ADR 0010 D1).

### Design review of P7 to P10

The children's ideas from 2026-12-30 follow. Each has a design review: how
it would look, whether it fits the game, and what to watch.

The game's look is a matchday. It has a mown-pitch ground, red and yellow
referee cards as the accent colours (`--accent`, `--booking`), Bowlby One
headings and Saira Condensed numbers. Everything is drawn by this project.
A new feature fits when it could be drawn in that style and feels like
football. It must also keep the honest mechanics in the
`child-safety-privacy` skill: coins from play, odds shown, and nothing sold
against a clock.

### P7. Unlock more cards as the collection grows

A child asked, on 2026-12-30: "Once somebody collects all of the cards,
they can choose to increase from 200 to 500, then 750, then 10k". After a
certain stage, a button makes cards available that were not there before.

What the site does today:

- 292 players, all in the packs from the start.
- More players come in waves (ADR 0008 D6). Each player needs a licensed
  photo through the pipeline, so the set grows by hundreds, not thousands.

Design review:

- **Fit: strong.** It turns the waves into goals that the child can see.
  It also gives the Cards tab an ending, then a new start.
- **Look.** A collection meter on the Cards tab, drawn like a stadium
  scoreboard in Saira Condensed numbers. The next wave shows as a row of
  locked card backs in the wave's colours, named by league ("Serie A
  opens at 230 cards"). Opening a wave plays the existing pack tear and
  deal-in motion (T-0341, T-0343), so it reuses work already built.
- **Watch: the last cards.** Collecting every card means hunting the last
  few among duplicates, which can take dozens of packs. That feels like a
  grind, not a reward. Unlock at a share of the set (for example 80 in
  100), not at every card.
- **Watch: the numbers.** Show the next step only. "10k" can't come for
  years, and a target that never moves reads as broken.
- The child chooses when to open the next wave, as asked. Packs then draw
  from the larger set, so new cards come at the same odds.

Questions for the tech lead:

1. Does a wave open at a share of the collection, or at every card?
2. Are unopened waves hidden, or shown locked?
3. Does a child who never opens a wave still get later players, or only by
   unlocking?

### P8. Rarer packs: an Icons pack and club packs

A child asked for packs "besides the 2 types": rarer ones, "like a team of
icons or new teams i.e. Real Madrid or Barcelona".

What is decided: team packs (ADR 0010 D4) hold 10 cards of one club for
10 coins, with the club's name and colours and never its crest. Special
editions (D5) are gold-foil cards that never expire.

Design review:

- **Club packs: strong fit, already decided.** The pack wrapper takes the
  club's two colours, so Real Madrid reads white and gold and Barcelona
  blue and claret, with the name and no crest. This brings colour to the
  Shop at no licence cost. Each club needs 10 players in the set first.
- **An all-Icons pack: weak fit as asked.** An Icon is the rarest pull, at
  3 in 100 lucky cards. A pack of only Icons makes every Icon cheap and
  ends the moment of pulling one. A better shape is an **Icon pack** with
  more lucky slots, its odds printed on the wrapper and a price high
  enough to save up for. The pack's look is the Icon tier's foil and
  glow, so it is the most special thing on the Shop shelf.
- The odds shown must be the odds used, as for every pack.

Questions for the tech lead:

1. Club packs: build them with Phase 3 (the shop)?
2. An Icon pack with more lucky slots: yes or no? If yes, the price and the
   odds go into an addition to ADR 0010.

### P9. Scan real cards into the game

A child asked that "people can scan their actual physical cards they have
and those cards get added to their game".

Design review:

- **Fit: poor. The lead suggests no.**
- It needs the camera, which needs a decision record first
  (`child-safety-privacy`).
- Bought cards carry a card maker's design and ratings. The game shows
  only its own designs and its own formula (AGENTS.md rule 8).
- Nothing could stop a scan of a friend's card or a photo on a screen, so
  every card would come for free and collecting would mean nothing.
- Something the children could have instead: a "Do you have this card in
  real life?" tick on a card's back, kept on the device. It adds no card
  to the game. It only lets a child mark the cards they own in real life.

Question for the tech lead:

1. Say no to scanning? Offer the tick instead, or nothing?

### P10. A mini profile, an animal guide and the Mystical dragon

A child asked for a mini profile with a nickname and an animal icon. The
animal tells a new player what to do on their first go, in a speech
bubble: "click on the packs button to open your two starter packs".
Animals are earned by tasks, such as getting 500 cards, and bought in the
shop. The rarest is a dragon called **Mystical**, and it is the last one
earned.

What is decided: the Me tab holds a drawn character with clothes and a
trophy cabinet (ADR 0010 D6, D7). A typed name stays on the device.

Design review:

- **The guide: strong fit.** A speech bubble that points at the real
  button on a first go teaches faster than the Guide page. It shows one
  tip at a time. It's always skippable, never blocks a tap, and is read
  out by screen readers as a status message.
- **Watch: two of "me".** An animal profile next to the D6 character gives
  the Me tab two identities. The lead suggests the animal is a
  **mascot**, the character's sidekick, as clubs have mascots. The
  character is the child; the mascot is the friend who gives tips.
- **Look.** The mascots are drawn in the character's flat style and wear a
  kit in the child's colours: a fox, an owl in goalkeeper gloves, a bull.
  Mystical is the one fantasy creature. It takes the Icon tier's foil and
  glow, so it reads as the top of the set and still belongs to the game.
- **Earning them: strong fit.** Tasks such as "open 500 cards" or "win a
  match" fill the trophy cabinet. Each mascot is a trophy, and Mystical
  is the last. Tasks never reset or expire.
- **Buying them: fine, with a change.** "Limited edition" mascots can't be
  sold against a clock. They follow D5: always on sale once released.
  Mystical is earned only, so it stays the hardest to get.
- **The nickname.** A typed name needs a decision record
  (`child-safety-privacy`). A nickname built from fixed words, such as
  "Speedy Fox", fits the game's voice, keeps typed words out of the game
  and needs no keyboard on a phone.
- **Name.** "Mystical" is the children's own word. Keep it.

Questions for the tech lead:

1. Is the animal a mascot beside the character, or does it replace the
   character?
2. Nickname from fixed words, or typed and kept on the device?
3. Build the first-go guide first, ahead of the shop?

## Review history

| Reviewed at          | Decision | Notes                                                                                                                                                                   |
| -------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-28T05:10:40Z | Drafted  | Initial version, from the prototype, ADRs 0008 to 0010, and the tech lead's note.                                                                                       |
| 2026-11-28T06:22:35Z | Answered | The tech lead answered P1, P2 question 1 and P3 question 1. Briefs T-0203 to T-0209 added.                                                                              |
| 2026-11-28T20:45:00Z | Added    | P4 live match and P5 music, sound and commentary, from the tech lead's answers. Built list updated after the deploy.                                                    |
| 2026-11-28T20:45:34Z | Added    | P6 buying several packs and selling duplicates, from a child's request passed on by the tech lead.                                                                      |
| 2026-12-13T13:10:14Z | Updated  | Built list brought to date: live match, sound and commentary, training, offline play and install; player set to 292; rows 4 and 5 narrowed; P1, P4 and P5 marked built. |
| 2026-12-30T09:00:00Z | Added    | P7 to P10 from the children's ideas passed on by the tech lead, each with a design review. |

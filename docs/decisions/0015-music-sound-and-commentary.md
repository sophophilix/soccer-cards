# ADR 0015: Music, sound and commentary

> Status: Accepted
> Created: 2026-11-28T20:40:36Z
> Last reviewed: 2026-12-01T21:40:00Z
> Amended: 2026-11-30, D1, D3, D4 and D6 (see "Amendment 1"); D3, D4, D5, D6 and D7 (see "Amendment 2"); 2026-12-01, D4, D5 and D6 (see "Amendment 3")
> Next review: Not scheduled

## Review guide

Decision requested: add background music, match sounds and recorded
commentary to matches and games, with the rules below.

Check these points:

- [ ] D2: sound starts after the first tap, with a mute button on every
      screen that has sound.
- [ ] D4: where the music and recordings come from, and their licences.
- [ ] D5: the recorded commentary lines, which never say a player's name.
- [ ] D6: the size limit and how sound loads.

Respond with `approve`, `approve with follow-up: <action>` or
`request changes: <specific issue>`.

## Summary

Children playing the site asked for background music "like how they have
in FIFA", and for commentary. The tech lead chose, on 2026-11-28:

- music and crowd sounds during matches and games only, with menus, cards
  and the guide quiet
- sound on from the child's first tap, with a mute button always visible
  and remembered on the device
- recorded commentary lines such as "GOAL!" and "What a save!", plus crowd
  and whistle, with player names in the on-screen text only

This record sets the rest: controls, sources, licences, size and
accessibility.

## Context

- AGENTS.md rule 7: no request to another host from the running site.
  Rule 8: licensed content only, with credits.
- ADR 0003 sets the licence check and credits for photos. Sound needs the
  same.
- ADR 0014 (proposed) adds a live match with an on-screen text commentary.
- Browsers block sound until the person taps or presses a key on the page.
- WCAG 2.2 success criterion 1.4.2: sound that plays for more than 3
  seconds needs a control to stop it.
- Commercial game music is licensed chart music. This project can't use it.

## Decisions

**D1. Where sound plays.** Background music and sounds play on the Match
screens (the card match and the live match) and on each game screen. Menus,
packs, cards, the shop and the guide stay silent.

**D2. Turning it on and off.** Sound starts after the child's first tap or
key press on a screen with sound. A mute button sits in the same place on
every screen with sound. It has two switches, Music and Sounds, where Sounds
covers crowd, whistle, commentary and game effects. The choices are kept on
the device, like the coins. Sound stops when the page is hidden.

**D3. What plays.**

| Where      | Music                    | Sounds                                      |
| ---------- | ------------------------ | ------------------------------------------- |
| Card match | One upbeat loop          | Crowd, whistle, goal roar, recorded lines   |
| Live match | One upbeat loop, quieter | Crowd, whistle, kicks, recorded lines       |
| Games      | One calm loop            | A soft chime for right, a low one for wrong |
| Penalties  | Music fades out          | Crowd hush, whistle, roar or groan          |

**D4. Sources and licences.** Every music track and sound comes through a
licence check in the data pipeline, as photos do. It must be public domain
(CC0) or CC BY, and each file's credit shows on the credits page. The
pipeline fetches the files when it builds. The site serves them from its
own domain. No recording of a child's voice is used.

**D5. Commentary lines.** A fixed list of about 20 short recorded lines,
such as "Kick-off!", "GOAL!", "What a save!", "So close!", "Half time" and
"Full time". A line plays on its event, and never twice in a row. No line
says a player's name. The on-screen text commentary (ADR 0014 D8) names the
players.

**D6. Size and loading.** All sound together is at most 2 MB, in a format
every current browser plays. It loads only after the first tap on a screen
with sound, so a child who never plays a match never downloads it. Once
loaded, it works offline.

**D7. Accessibility.** Every recorded line has the same words in the text
commentary, so a deaf child misses nothing. The mute button has a visible
label and works with the keyboard. Music stays quieter than the commentary.

## Amendment 1 (2026-11-30)

The tech lead listened to the first shortlist on 2026-11-30. The banjo
music and the clapping crowd were "very poor", and the music lacked "the
upbeat catchy tone that sports needs". They chose "Boom" by Jason Shaw
and a large stadium-style crowd by eguobyte, asked for "background music
as the game starts", tuned "such that its catchy and fades etc and not
too jarry", and chose to cut loops rather than raise the size limit.
These replace the matching parts of D1, D3, D4 and D6.

**D1, amended. Where sound plays.** Music plays on every screen from the
child's first tap or key press, and carries on across screens without
starting again. Sound effects still play only on the Match and game
screens.

**D2, added to.** The mute button sits in the same place on every screen,
since every screen now has music.

**D3, amended. What plays.**

| Where      | Music                         | Sounds                                      |
| ---------- | ----------------------------- | ------------------------------------------- |
| Menus      | The music loop, quiet         | None                                        |
| Card match | The music loop                | Crowd loop, whistle, goal cheer             |
| Live match | The music loop, quieter       | Crowd loop, whistle, kicks, goal cheer      |
| Games      | The music loop, quieter       | A soft chime for right, a low one for wrong |
| Penalties  | Music fades out, then back in | Crowd, whistle, cheer                       |

**D3a. How it moves.** Music fades in over about 2 seconds when it starts,
and fades out over about 1.5 seconds when it stops, when the page is
hidden, or when Music is switched off. A change of level between screens
is a fade, never a jump. The music dips for a whistle, a goal cheer or a
recorded line, then comes back up. Nothing starts or stops with a click.

**D4, added to.** The pipeline may cut a loop from a checked file and fade
its ends together so it repeats without a seam. It uses `ffmpeg` at build
time only; the site never runs it. The credit of an edited file says how
it was changed, as CC BY asks. The size limit applies to the published
loop, not to the file on Commons.

**D6, amended.** The 2 MB limit and the loading rules stay. Music loads
after the first tap on any screen. The site falls back to the tones the
browser makes when a file can't load.

The chosen files, all checked by the pipeline on 2026-11-30:

| Role        | Commons file                                           | Licence       |
| ----------- | ------------------------------------------------------ | ------------- |
| music-match | Jason Shaw - Boom.ogg                                  | CC BY 3.0 US  |
| crowd       | 360703 eguobyte large-crowd-medium-distance-stereo.wav | CC0           |
| whistle     | 218318 splicesound referee-whistle-blow-gymnasium.wav  | CC0           |
| goal-roar   | Hurray.ogg                                             | Public domain |
| kick        | Hit (Gravity Sound).mp3                                | CC BY 4.0     |

## Amendment 2 (2026-11-30)

The site went live with the chosen sounds on 2026-11-30. The tech lead
then dropped the goal cheer, "a bit cheap", and asked for spoken
commentary: two commentators, where one "says it and the other one
compliments it with something more emphatic or gives another opinion".
They listened to samples and chose a deep American voice for the lead and
a British voice for the second commentator, made to sound more natural.
These replace D5 and the matching parts of D3, D4 and D6.

**D3, amended.** The goal cheer (`goal-roar`) is removed. A goal gets the
lead commentator's goal call instead, over the crowd loop. Each place in
the D3 table that lists a goal cheer now means the goal call.

**D4, added to. Making the voices.** The commentary is made on the
team's computer, never by the site and never by another company's
service. Two voice programs make it:

- Kokoro v1.0 (Apache 2.0) makes the two base voices, `am_onyx` for the
  lead and `bm_daniel` for the second commentator.
- Chatterbox (MIT) speaks each line in those voices, with more feeling.
  It adds an inaudible mark that shows the audio is made by a computer.

Both voices are made by a computer. No voice copies a real person, a real
commentator or a child. The script that makes the lines, with each line's
words, voice, feeling setting and seed, is kept in the repository so a
line can be made again. Its packages stay out of the site and out of CI.
The tech lead, or the children, pick the best of 2 or 3 takes of each
line. The credits page names both programs and their licences.

**D5, replaced. Two commentators.**

- **The lead** says what happens, as it happens: kick-off, winning the
  ball, a shot, a goal, a miss, a save, half time and full time. Each
  event has a few lines, each in 3 levels: calm, building and huge. The
  game picks the level from the match: the minute, the score and whether
  the goal levels it or wins it.
- **The second commentator** answers, either with feeling ("Oh, what a
  finish!") or with another view ("I think the keeper will want that one
  back"). Answers are marked with the moments they suit, such as a late
  goal, an equaliser or a second miss in a row, and are not tied to one
  lead line.
- **When they speak.** The second commentator answers every goal and
  about one other moment in three. They speak only after the lead
  finishes. A goal call cuts across anything being said. No clip plays
  again until several others have played. The music dips while either
  speaks, as D3a sets.
- **What they say.** Friendly words only. They never mock a player or the
  child. The opponent is "the AI". No line says a player's name; the
  on-screen text names the players.
- About 120 short clips in all.

**D6, amended.** Commentary is saved at speech quality (mono MP3, about
48 kbps), about 700 KB for the whole set. With the goal cheer gone, all
sound stays under the 2 MB limit. Commentary loads with the other sounds,
after the first tap.

**D7, added to.** The text commentary shows each spoken line too, marked
with who said it, so a deaf child misses nothing. The Sounds switch turns
commentary off; Music stays separate.

Later, each needing the tech lead's choice: a build-up before kick-off
(the weather and the line-ups), and spoken player names. Names would need
a pronunciation check with each new batch of players.

## Amendment 3 (2026-12-01)

The voice tool made 3 takes of each of the 116 lines. The browser could
not play them from disk, so the tech lead asked the lead to pick: "i
think its ok for you to pick on my behalf". The lead transcribed every
take with a local speech recogniser and chose, for each line, the take
whose words matched the script, then the one closest to the middle
length. No line needed a new take. The chosen takes come to 235 seconds
of speech, 1.6 MB at 48 kbps, so the 700 KB estimate in D6 was too low,
and with the music and crowd (736 KB) the sound would pass the 2 MB
limit. The tech lead chose 32 kbps ("ok"). This replaces the matching
part of D6.

**D6, amended.** Commentary is saved as mono MP3 at 32 kbps, about 1 MB
for the whole set. All sound together stays under 2 MB, and the pipeline
checks that limit over the sounds and the commentary together.

**D4, added to.** The chosen take of each line, with its seed, is kept
in the repository with the line list. The published clips are made
from those takes; the site never runs the voice programs.

**D5, added to.** The commentary is published as its own list,
`commentary.json`, beside `sounds.json`. Each clip carries its line's
speaker, event, level or tags and kind, and its words, so the site can
choose a line and show its text (D7) from one file.

## Consequences

- The data pipeline gains a sound source with a licence check and credits,
  much like its photo source.
- The web app gains one sound module that every screen with sound uses, so
  the mute rules live in one place.
- A test checks that nothing plays before the first input and nothing plays
  when muted.
- Build order, each a small brief:
  1. The sound module and the mute button, with sounds the browser
     generates, so it works before any file is chosen.
  2. The pipeline's sound source, licence check and credits.
  3. Music and sounds on the card match and the penalties.
  4. Music and chimes on the games.
  5. Sounds and lines on the live match, after ADR 0014.

## Alternatives considered

- **Spoken player names with the browser's voice.** Sounds robotic, and
  some browsers send the text to another company's servers to speak it,
  which breaks rule 7. The tech lead chose recorded lines.
- **A recorded crowd cheer for goals.** Chosen in Amendment 1, then
  dropped as "a bit cheap" for the lead's goal call in Amendment 2.
- **One commentator.** Simpler, but repeats sooner. The tech lead chose
  two, one answering the other.
- **A voice service from another company.** More natural voices, but the
  words would go to that company, and voices made on our own computer
  sounded good enough in the samples.
- **Sound off until the child turns it on.** Quieter in a classroom, but
  many children wouldn't find it. The tech lead chose on after the first
  tap.
- **Music on every screen.** The tech lead first chose matches and games
  only, then chose music on every screen in Amendment 1.
- **A bigger size limit for whole tracks.** About 6 MB for Boom and the
  crowd in full. More to download on a phone. The tech lead chose cut loops.
- **Music the browser generates.** No licence to check and no files, but it
  sounds thin. It stays as the fallback in the first brief.

## Review history

| Reviewed at          | Decision | Notes                                                                                                                                                                    |
| -------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-11-28T20:40:36Z | Drafted  | From the children's suggestion and the tech lead's answers of 2026-11-28.                                                                                                |
| 2026-11-28T20:43:37Z | Accepted | Approved by the tech lead in the main session: "approved ADR 0014 and 0015".                                                                                             |
| 2026-11-30T01:15:10Z | Amended  | Amendment 1 from the tech lead's listening session in the main session; the tech lead approves it by merging the plan pull request.                                      |
| 2026-11-30T12:39:05Z | Amended  | Amendment 2: two commentators and no goal cheer, from the tech lead's listening session in the main session; the tech lead approves it by merging the plan pull request. |
| 2026-12-01T21:40:00Z | Amended  | Amendment 3: 32 kbps commentary and its own published list, after the lead picked takes for the tech lead; the tech lead approves it by merging the plan pull request. |

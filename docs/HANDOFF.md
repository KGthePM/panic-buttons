# Panic Buttons: handoff

Updated Dec 23, 2026. Start here in a new chat. Update this file at the end of every session.

## Progress

| Step | Status | Spec |
|---|---|---|
| Phase 0: engine | Done | `PLAN-panic-buttons.md` |
| Hot Wire | Playable, copied from the earlier project. The owner played it Dec 23: fun. Starts are now random and later rounds longer | `SPEC-hot-wire.md` (section 10 wins) |
| **Sewer Slap** | **Phase 2 done: playable.** The owner played it Dec 23: hard for a human, so Yanks are off for now. Phase 3 (polish) waits for human testing, after all games are built | `SPEC-sewer-slap.md` (the box at the top wins) |
| **Don't Move** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, after all games are built | `SPEC-dont-move.md` (the box at the top wins) |
| **Mayday** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing | `SPEC-mayday.md` (the box at the top wins) |

## Prompt for the next chat

```
We're continuing Panic Buttons in this repo. All four games and the
music radio are built and playable. Read docs/HANDOFF.md, docs/BUILD-LOG.md and
section 2 (pack rules) of docs/PLAN-panic-buttons.md.
The PC can host, and dev mode can be used without a phone.
Next: the rest of the dev controls (jump to the moment, bots that play like people,
info panel), then radio shuffle and radio DJs. See "Next up" 1 to 3 in the handoff. Also fix what came out of playing on real phones ("Waiting on the owner").
```

## Done Dec 23: the PC can host
- **How it works:** move the mouse on the TV page and a crown appears bottom right. Click a game to pick it, the radio for the stations, the crown for the rest (start, settings, pause, skip, end, players). Esc closes the panel. Without a mouse the TV looks as before.
- **The host's phone works at the same time.** The last tap wins.
- **Redo ring and Reassign** are on the PC too. The server does them in the host's name.
- **The PC can remove the host.** The next phone in line takes over.
- **Code:** `tv/PcHost.jsx`, and `onHost` in `server/index.js`. A game adds its own PC buttons with `hostExtras` in `games.jsx`.

## Bots (Dec 23)
The host adds them before any game, on the phone or the PC: with the mouse in use, − and + are right on the TV's lobby, under the radio, and also behind the crown (`Bots` in `play/HostRemote.jsx`, "bots" in `server/engine/Room.js`). They make room for people. Dev mode keeps only the testing tools.

**Add soon (Dec 23): bot personalities.** Now that bots play in normal games, they all play about the same. The full idea is under "bots that play like people" in Next up 1. New for Don't Move since then: a brave one lets go late, a nervous one stops at every fake, and one with a grudge saves its tire for whoever hit it (a tire hits whoever is just ahead, so it has to wait for the right moment). In the server log the bots' reaction times are mixed in with the people's: leave them out when tuning.

## Next up 1: the rest of the dev controls
**Done Dec 23:** on the PC's game list, crown, "Dev mode" (or `/tv?dev=1` as before).
- Any number of bots, fill to the minimum or maximum, pause the bots, fast timers.
- Play with bots only, no phone needed: "Start now".
- "Open phone" next to a bot opens its phone in its own window. The bot plays on when you close it. Several at once is fine, and `pb_me` stays untouched.
- Only the PC can turn it on, and only on the game list. The server refuses the rest outside a dev room. Dev rooms show a blue Dev label on the TV and phones.
- In game code, ask `room.botPlays(id)`, not `p.bot`: a person may be playing that seat.

**Suggested, not built yet**
- **Better, jump to the moment:** each game lists its own test moments, like Hot Wire's explosion, Sewer Slap's King, Don't Move's Sudden Death, a Mayday fire or storm 3, and every end screen.
- **Better, bots that play like people (human mode)** (Dec 23). Each bot gets a personality for the whole game: quick, average or tipsy, which sets its speed, mistakes and habits. `scripts/sim-dont-move.mjs` already has such numbers (`PEOPLE`), and Mayday has `botSkill`.
  - In lobbies they join one by one and smash the button after a moment. Now they are ready at once.
  - Hot Wire: now they act on a 1.5 s beat and pick anyone. Give them their own timing, slower when it's tense, and grudges: pass it back to whoever passed it to them.
  - Sewer Slap: some slap everything, some always fall for the cop.
  - Don't Move: some are brave and let go late, some stop at every fake.
  - Mayday: now they hear the caller at once. Let them mishear, answer late or forget to pump.
  - They only act on what a person in that seat could see or hear.
  - Turn it off for plain, predictable bots when hunting a bug.
- **Better, a small info panel:** phase, time left, each phone's delay, and the ⏱ lines that now only go to the server log. The TV page then shows secrets, like Hot Wire's fuse, so only when asked for and only in dev rooms.
- **Check fast timers:** Hot Wire's fuse and Sewer Slap's rounds use `raw: true`, so they stay at normal speed.

## Next up 2: shuffle
Today a station is one song on a loop. The owner wants to choose between shuffle and a single station (Dec 23).

**Suggested, not built yet**
- A Shuffle button at the top of the stations, on the phone and the PC. Off at first, remembered like on/off.
- On: when a song ends, another station comes on at random, never the same one twice in a row. It keeps going across games instead of each game's own station.
- Picking a station turns shuffle off and stays on that one.
- `quietIn` still wins: Don't Move races stay silent. The lower volume during games stays too.
- The server picks the next station, so the TV and phones show the same one. The TV tells it when a song has ended (`el.loop` off in `audio/music.js`).

## Next up 3: radio DJs
The owner wants a voice like a GTA radio host at the start of a station, in the lobby and other places where it fits (Dec 23). Start with Kokoro. If the voice isn't good enough, replace it later.

**Suggested, not built yet**
- **A DJ per station:** its own Kokoro voice and personality, matching the music. Our own characters and jokes, nothing copied from GTA.
- **When:** as a station comes on, on the picker, in lobbies and on end screens. Never during play, where people listen for alerts and shout to each other.
- **Not too much:** lines of about 5 to 10 seconds, several per station, no repeats until all are used. A station the host only flicks past says nothing: wait a second or two first. No line in the last seconds before a game, and cut it off when the countdown starts.
- **Music steps back:** `duckMusic(true)` in `client/src/audio/music.js` already does this; nothing uses it yet. The song keeps playing under the voice.
- **Radio sound:** try a light band filter and compression, so it sounds like a radio. May also help hide that the voice is synthetic.
- **DJ on/off** in the tuner, separate from the music.
- **Recorded beforehand, as mp3s.** No voice is made while playing: the pack has no AI in the games. Changing the voice later means replacing files only.
- **How:** copy the earlier project/scripts/render_narrator.py` (it can render one line in several voices to compare) and learn from `client/src/audio/narratorManager.js`. Kokoro is in `~/Applications/kokoro-tts`.
- **The cast (Dec 23).** The owner approved seven, one per station: Nell (Night Shift, "perfect": her fun, provocative tone is the guide), Kiki Pop (Sugar Rush), Ruby Nightcap (Last Call Lounge), Sebastian Smooth (Easy Does It), Miles Overdue (Tick Tock FM), Tank (Heavy Boots) and Sunny Burns (Sunburn FM).
- **Still open: Cold Sweat.** Lefty's voice (`am_michael`) sounded like an audiobook, not like the music. The owner is choosing between Lefty in `am_puck` (speed 1.12) or `bm_lewis` (1.08), and two new DJs: Roxy Fuse (`af_kore`, 1.08) and Dante Sparks (`am_echo`, 1.1). Clips in `~/pb-dj-auditions/cold-sweat`. The script still has the old Lefty. Vince Velour was turned down as too intense.
- **Recording:** one line each so far, not in the game yet. Lines and voices are in `scripts/dj_script.json`, clips in `~/pb-dj-auditions/lineup`. `python3 scripts/render_djs.py OUT --mix` makes the voice alone and over its song; `--station` with `--voices` compares voices. Next: several lines per DJ, then put them on the TV.

## The music radio (done Dec 22)
- **The host tunes, the TV plays.** Between games the tuner is the button next to the crown. During a game it's behind the crown. Phones never load music.
- **Add a station:** put the loop in `client/public/audio/music/` and add one line to `client/src/audio/stations.js`.
- **What a game plays:** `music: '<station id>'` in its server mode, or leave it out for silence. `quietIn: ['LIVE']` lists phases with no music.
- **A station the host picks** sticks to that game for as long as the room is open. On/off is for the whole room, and the TV remembers it.
- **Volume:** `LEVEL` in `client/src/audio/music.js`. Full between games, lower during them.

| Where | Station |
|---|---|
| Picker | Last Call Lounge |
| Hot Wire | Cold Sweat |
| Sewer Slap | Sugar Rush |
| Mayday | Tick Tock FM |
| Don't Move | Night Shift, silent from Ready until the race is over |

## Later: a show host
Do the radio DJs first ("Next up 3"): same voices and player, more moments. The owner wants a voice that introduces the games, with random interludes tied to what players do (Dec 22). `duckMusic(true)` in `client/src/audio/music.js` already turns the music down while somebody talks; nothing uses it yet.
- The pack has no AI in the games, so these would be recorded lines, picked at random.

## What Sewer Slap added to the engine
- **Ring order:** `room.ring` and `server/engine/ring.js`.
- **Clock sync:** `serverNow()` in `client/src/server-clock.js`. Don't Move can use it as is.
- **Small timers inside a phase:** `room.after`.

## Decided
- **Keep testing light** (Dec 23). Per fix: `npm test` and one quick look at what changed. The long browser runs (`test/qa-*.mjs`) only when the owner asks, or for the one game whose core was rewritten. Say in one line what wasn't checked.
- Name Panic Buttons, port 3003, arcade emergency look.
- Order: Sewer Slap, Don't Move, Mayday.
- Human testing and polish come at the very end, once all the games are built (Dec 22). That includes Phase 3 of Sewer Slap and of every game after it.
- The host runs everything from their phone. The PC that shows the TV page can host too (Dec 23).
- The owner wants games kept simple: fix real gaps, don't add mechanics. Mayday's gaps and numbers are settled in the box at the top of its spec.

## Waiting on the owner
- [ ] Try hosting from the PC. Is the crown easy to find, and does it go away soon enough (3 seconds)?
All the games are built, so it's time to play them:
- [ ] Play Sewer Slap again without Yanks. Is it easier now, or are the pops still too quick? Is there enough to do with only your own phone? Do big slaps register, are the rumble and bonk loud enough, is 3 minutes long enough, and is the golden one too fast?
- [ ] Play Don't Move on Hard, and get caught on purpose. Is Hard hard enough now, is the whistle fun, is the boost for the closest call too much, does the laser sound right? Is Extra hard fun or too much? Items: which one is best, do they come too often, can you tap one while holding? Try the Handicap: is 3 seconds long enough, and 10 to pick?
- [x] Don't Move after the fix: two playtesters had a ball (Dec 23). Still open: buttons got stuck running, fixed Dec 23 (see the build log). Does a long hold ever get interrupted (menu, magnifier, swipe back)? Is anyone caught in the first two races, are the fakes fun, is the Whistle too mean? Read the ⏱ lines in the server log afterwards.
- [ ] Play Mayday on real phones. Is Rough too hard, is storm 1 too quiet, does anyone pump and miss everything? Can people read codes out fast enough, and do the alerts sound right? Read the ⏱ lines afterwards.
- [x] Listen to the radio. The owner: "sounds incredible" (Dec 23). Still open: does each name and game match its music?
- [ ] Play Hot Wire again: do the longer patterns from rounds 3 and 5 on Normal feel right? iPhone: does the screen stay on, and is there sound with the silent switch on? Android: does it buzz?

## Loose ends
- The server doesn't restart after a reboot (no service set up).
- Git is local only, nothing is pushed.
- The browser runs (`qa-browser.mjs`, `qa-sewer.mjs`, `qa-move.mjs`, `qa-mayday.mjs`, `qa-radio.mjs`) have only been done in Chrome.

## Running it
```
npm run build-client                     # after any change in client/
node server/index.js                     # port 3003; a restart closes every room
npm test                                 # 196 pass
```
- TV: `http://<PC address>:3003/tv`. Alone: crown, Dev mode, add bots, pick a game, "Start now" or "Open phone".
- Test on a spare port (`PORT=3047`), not 3003.
- The browser test and how to add a game are in `BUILD-LOG.md`.

# Panic Buttons: handoff

Updated Dec 22, 2026. Start here in a new chat. Update this file at the end of every session.

## Progress

| Step | Status | Spec |
|---|---|---|
| Phase 0: engine | Done | `PLAN-panic-buttons.md` |
| Hot Wire | Playable, copied from the earlier project. **Not yet tried on real phones in this version** | `SPEC-hot-wire.md` (section 10 wins) |
| **Sewer Slap** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, after all games are built | `SPEC-sewer-slap.md` (the box at the top wins) |
| **Don't Move** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing, after all games are built | `SPEC-dont-move.md` (the box at the top wins) |
| **Mayday** | **Phase 2 done: playable.** Phase 3 (polish) waits for human testing | `SPEC-mayday.md` (the box at the top wins) |

## Prompt for the next chat

```
We're continuing Panic Buttons in this repo. All four games are on main and playable.
Read docs/HANDOFF.md, docs/BUILD-LOG.md and section 2 (pack rules) of
docs/PLAN-panic-buttons.md.
Next: the music radio, like the one in the earlier project, with the same music.
See "Next up: the music radio" in the handoff.
```

## Next up: the music radio
The owner wants the music select radio from the earlier project in this pack, with the same music (Dec 22).

**How it works there** (the earlier project, read-only: copy, don't change)
- `client/src/audio/Radio.jsx`: a small transistor radio on the TV. Click it and it opens: a dial with a needle, 9 stations, an ON AIR light and a power switch. Its look is in `client/src/index.css`, from "The table radio".
- `client/src/audio/musicManager.js`: loops, crossfades, mute, and turning down under speech. Uses `howler`, which this pack doesn't have. `useMusic.js` starts the right track for each screen.
- On/off is remembered (`so_music` in `store.js`). Phones never play music.
- **Music:** the 9 files `client/public/audio/music/music-a-loop.mp3` to `music-i-loop.mp3`. Skip the ones without `-loop`, they're the originals. `docs/AUDIO-POOL.md` describes each track.
- Its tests: `qa-music.mjs`, `qa-music-menu.mjs`, `qa-music-deepcuts.mjs`.

**Decided (Dec 22)**
- **Same flow as the rest of the pack:** the TV is the main screen and plays the music, the host picks the station on their phone. The TV's radio shows what's on. The owner tests it later and changes what doesn't feel right.
- **Music is per game,** and a game may have none. One line per game says which station it starts on, or silence. Don't Move: silent during races, because you listen for footsteps and the siren.
- **New station names** that say what kind of music it is. First ideas are below.
- **The owner will add more styles.** A new track should only take a file and one line in the station list. How to trim a loop: `docs/AUDIO-POOL.md` over there.
- Game sounds come first: the Hot Wire crackle, Sewer Slap rumble and Mayday alerts must stay easy to hear.

**Station names, first ideas.** Based on the notes in `AUDIO-POOL.md`, not on listening, so check them by ear:

| Track | Sounds like | Name |
|---|---|---|
| a | Tense groove, 92 BPM | COLD SWEAT |
| b | Steady suspense, 96 BPM | TICK TOCK FM |
| c | Dark slow lounge, lots of bass | LAST CALL LOUNGE |
| d | Dark noir pulse | TRENCH COAT |
| e | Bright and busy, 99 BPM | SUGAR RUSH |
| f | Smooth and mellow | EASY DOES IT |
| g | Slow, heavy beat, 68 BPM | HEAVY BOOTS |
| h | Slowest, atmospheric | NIGHT SHIFT |
| i | Beach, high energy | SUNBURN FM |

## Later: a show host
The owner wants a voice that introduces the games, with random interludes tied to what players do (Dec 22). Not part of the radio step, but build the music so it can turn down while somebody talks (`duckMusic` over there already does).
- The pack has no AI in the games, so these would be recorded lines, picked at random.

## What Sewer Slap added to the engine
- **Ring order:** `room.ring` and `server/engine/ring.js`.
- **Clock sync:** `serverNow()` in `client/src/server-clock.js`. Don't Move can use it as is.
- **Small timers inside a phase:** `room.after`.

## Decided
- Name Panic Buttons, port 3003, arcade emergency look.
- Order: Sewer Slap, Don't Move, Mayday.
- Human testing and polish come at the very end, once all the games are built (Dec 22). That includes Phase 3 of Sewer Slap and of every game after it.
- The host runs everything from their phone. The TV only watches.
- The owner wants games kept simple: fix real gaps, don't add mechanics. Mayday's gaps and numbers are settled in the box at the top of its spec.

## Waiting on the owner
All the games are built, so it's time to play them:
- [ ] Play Sewer Slap on real phones. Do big slaps register, are the rumble and bonk loud enough, is 3 minutes long enough, and is the golden one too fast?
- [ ] Play Don't Move on real phones. Does a long hold ever get interrupted (menu, magnifier, swipe back)? Is anyone caught in the first two races, are the fakes fun, is the Whistle too mean? Read the ⏱ lines in the server log afterwards.
- [ ] Play Mayday on real phones. Is Rough too hard, is storm 1 too quiet, does anyone pump and miss everything? Can people read codes out fast enough, and do the alerts sound right? Read the ⏱ lines afterwards.
- [ ] Play Hot Wire on real phones. iPhone: does the screen stay on, and is there sound with the silent switch on? Android: does it buzz?
- [ ] If phones can't load the page: `sudo ufw allow 3003/tcp`.

## Loose ends
- No music yet: see "Next up". It replaces the plan's short loop per game.
- The server doesn't restart after a reboot (no service set up).
- Git is local only, nothing is pushed.
- The browser runs (`qa-browser.mjs`, `qa-sewer.mjs`, `qa-move.mjs`, `qa-mayday.mjs`) have only been done in Chrome.

## Running it
```
npm run build-client                     # after any change in client/
node server/index.js                     # port 3003; a restart closes every room
npm test                                 # 160 pass
```
- TV: `http://<PC address>:3003/tv`. Alone: add `?dev=1`, join by phone, tap the crown, add bots.
- Test on a spare port (`PORT=3047`), not 3003.
- The browser test and how to add a game are in `BUILD-LOG.md`.

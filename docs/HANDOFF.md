# Panic Buttons: handoff

Updated Dec 23, 2026. Start here in a new chat. Update this file at the end of every session.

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
We're continuing Panic Buttons in this repo. All four games and the
music radio are built and playable. Read docs/HANDOFF.md, docs/BUILD-LOG.md and
section 2 (pack rules) of docs/PLAN-panic-buttons.md.
Next: let the PC (the TV page) host too, then dev controls, radio shuffle and
radio DJs. See "Next up" 1 to 4 in the handoff. Also fix what came out of playing on real phones ("Waiting on the owner").
```

## Next up 1: the PC can host
The owner wants to run the room from the PC that shows the TV page too (Dec 23). It feels natural, and people will walk up and click the radio or a game. Whatever is clicked there counts as if the host did it.

**Suggested, not built yet**
- **Both work at once:** the PC and the host's phone. The last tap wins. The first phone in is still the host.
- **Click what you see:** a game card picks that game, and the radio opens its stations. A small crown opens the rest: settings, start, pause, skip, end, players.
- **Made for a mouse:** the crown shows when the mouse moves and hides again. A TV without a mouse looks the same as now.
- **Same safety as the phone:** skip, end and remove need a second click.
- **Server:** `onHost` in `server/index.js` also accepts a socket that is watching the room (`socket.data.tvRoom`, `room.tvSockets`). `host:kick` and `host:radio` go through it too. Reuse the pieces in `HostRemote.jsx`.
- **Stays on the host's phone:** what the host does as a player, like tapping first in Sewer Slap's ring. Redo ring and Mayday's Reassign are `player:` actions: decide while building.
- **Secrets:** the TV page still never gets private info.
- **Test:** the PC runs a whole game, a guest's phone still can't, and a PC can't touch another room.

## Next up 2: dev testing controls
The owner wants dev controls like the ones in the earlier project, but better (Dec 23). Second because they use the PC controls from step 1 and make everything after them quicker to test.

**The earlier project has** (`docs/BUILD-LOG.md` over there, "Dev mode", and `client/src/host/HostApp.jsx`): a Dev mode button on the picker, add or clear bots, step the bots once or let them play by themselves, fast timers, and opening any seat's phone in a new tab. The bot stops while its tab is open.

**This pack has:** dev mode only through `/tv?dev=1`, then 0, 3, 5 or 9 bots and fast timers in the host's crown. Bots always play by themselves.

**Suggested, not built yet**
- **Bots always just play** (Dec 23). Adding one is enough: no "Bots act" button and no auto-drive to switch on, like in the earlier project. Keep it as it is here now.
- **Same as there:** turn dev mode on from the PC without typing an address, and any number of bots. Pausing the bots is an extra for hunting bugs, never needed to play.
- **Open any seat's phone** in its own tab, and play it instead of the bot. Several at once, so one person can try every role. The seat's token goes to dev TVs only, never to phones, and the tab must not overwrite `pb_me`.
- **Better, jump to the moment:** each game lists its own test moments, like Hot Wire's explosion, Sewer Slap's King, Don't Move's Sudden Death, a Mayday fire or storm 3, and every end screen.
- **Better, host without a phone:** in dev mode the PC can start a game with bots only.
- **Better, bots that play like people (human mode)** (Dec 23). Each bot gets a personality for the whole game: quick, average or tipsy, which sets its speed, mistakes and habits. `scripts/sim-dont-move.mjs` already has such numbers (`PEOPLE`), and Mayday has `botSkill`.
  - In lobbies they join one by one and smash the button after a moment. Now they are ready at once.
  - Hot Wire: now they act on a 1.5 s beat and pick anyone. Give them their own timing, slower when it's tense, and grudges: pass it back to whoever passed it to them.
  - Sewer Slap: some slap everything, some steal a lot, some always fall for the cop.
  - Don't Move: some are brave and let go late, some stop at every fake.
  - Mayday: now they hear the caller at once. Let them mishear, answer late or forget to pump.
  - They only act on what a person in that seat could see or hear.
  - Turn it off for plain, predictable bots when hunting a bug.
- **Better, a small info panel:** phase, time left, each phone's delay, and the ⏱ lines that now only go to the server log. The TV page then shows secrets, like Hot Wire's fuse, so only when asked for and only in dev rooms.
- **Check fast timers:** Hot Wire's fuse and Sewer Slap's rounds use `raw: true`, so they stay at normal speed.
- **Never in a real game:** the server refuses all of this outside a dev room, and dev rooms show a clear DEV label. Test both.

## Next up 3: shuffle
Today a station is one song on a loop. The owner wants to choose between shuffle and a single station (Dec 23).

**Suggested, not built yet**
- A Shuffle button at the top of the stations, on the phone and the PC. Off at first, remembered like on/off.
- On: when a song ends, another station comes on at random, never the same one twice in a row. It keeps going across games instead of each game's own station.
- Picking a station turns shuffle off and stays on that one.
- `quietIn` still wins: Don't Move races stay silent. The lower volume during games stays too.
- The server picks the next station, so the TV and phones show the same one. The TV tells it when a song has ended (`el.loop` off in `audio/music.js`).

## Next up 4: radio DJs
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
- **First step:** two or three DJs with one line each, for the owner to hear. Write the rest after that.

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
Do the radio DJs first ("Next up 4"): same voices and player, more moments. The owner wants a voice that introduces the games, with random interludes tied to what players do (Dec 22). `duckMusic(true)` in `client/src/audio/music.js` already turns the music down while somebody talks; nothing uses it yet.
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
- The host runs everything from their phone. The TV only watches. **Changing (Dec 23):** the PC may host too, see "Next up 1".
- The owner wants games kept simple: fix real gaps, don't add mechanics. Mayday's gaps and numbers are settled in the box at the top of its spec.

## Waiting on the owner
All the games are built, so it's time to play them:
- [ ] Play Sewer Slap on real phones. Do big slaps register, are the rumble and bonk loud enough, is 3 minutes long enough, and is the golden one too fast?
- [ ] Play Don't Move on real phones. Does a long hold ever get interrupted (menu, magnifier, swipe back)? Is anyone caught in the first two races, are the fakes fun, is the Whistle too mean? Read the ⏱ lines in the server log afterwards.
- [ ] Play Mayday on real phones. Is Rough too hard, is storm 1 too quiet, does anyone pump and miss everything? Can people read codes out fast enough, and do the alerts sound right? Read the ⏱ lines afterwards.
- [x] Listen to the radio. The owner: "sounds incredible" (Dec 23). Still open: does each name and game match its music?
- [ ] Play Hot Wire on real phones. iPhone: does the screen stay on, and is there sound with the silent switch on? Android: does it buzz?

## Loose ends
- The server doesn't restart after a reboot (no service set up).
- Git is local only, nothing is pushed.
- The browser runs (`qa-browser.mjs`, `qa-sewer.mjs`, `qa-move.mjs`, `qa-mayday.mjs`, `qa-radio.mjs`) have only been done in Chrome.

## Running it
```
npm run build-client                     # after any change in client/
node server/index.js                     # port 3003; a restart closes every room
npm test                                 # 168 pass
```
- TV: `http://<PC address>:3003/tv`. Alone: add `?dev=1`, join by phone, tap the crown, add bots.
- Test on a spare port (`PORT=3047`), not 3003.
- The browser test and how to add a game are in `BUILD-LOG.md`.

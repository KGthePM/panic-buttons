# Build log

Newest first.

## 2026-12-22: Sewer Slap Phase 2, screens and sound

**Done**
- **Playable from the picker**, with Gentle mode in the settings. Screens and sounds are in `client/src/sewer/`.
- **Phone:** lid, rumble, pop, Yank arrows, freeze, splats. The whole screen is the target. All tap rules are in `sewer-state.js` (`readTap`), with tests.
- **TV:** lobby street, ring setup, tunnels, Stolen and Busted, the King, slow-motion replay, winner and stats. Dwellers are placed from the server's clock (`tv-motion.js`).
- **Sound:** all synthesized, no files.

**Decided while building**
- **Left is left:** your left neighbor is on your left on the TV too, so the street fills from right to left.
- **Host goes first:** other phones can't tap into the ring before the host, because people are still smashing the red button.
- **Host controls during a round:** press and hold the crown. A quick touch counts as a slap.
- **A few kind rules on the phone:** taps in the first 0.2 s of a rumble, or 0.2 s after your lid closes, do nothing. Tapping an arrow up to 0.5 s after it goes out is a late Yank and freezes you.
- **The freeze says why:** "Too soon" or "Too late".
- **The cop is blue, not red**, because red means "press me" in this pack.

**Tested in Chrome:** a full game with a TV and 5 phones (pause, a dropped phone, a latecomer, the King, a winner), 8 players on fast timers, a forced tie into sudden death, and the Hot Wire run. Pops show on the TV and phones about 25 ms apart (half of them; 9 in 10 within 60 ms), all on one computer.

**Not tested:** real phones, and nobody has listened to the sounds. A meter shows they play; whether they sound good needs ears.

**How to test:** `PORT=3047 node server/index.js`, then `node test/qa-sewer.mjs http://<LAN IP>:3047 /tmp/pb-sewer` (about 5 minutes, saves screenshots).

**Next:** Don't Move. Phase 3 (polish) waits until all the games are built and people have played them.

## 2026-12-22: Sewer Slap Phase 1, the game on the server

**Done**
- **Rules** (`server/modes/sewer-slap.js`): ring setup, 4 rounds, slaps, Yanks, freezes, Manhole Mayhem, tie-breaks, Gentle mode, bots.
- **Engine:** seating order (`server/engine/ring.js`, `room.ring`), many small timers inside a phase (`room.after`, with `onPause`/`onResume` on a phase), and real clock sync (`client/src/server-clock.js`), which the TV and all phones now run.
- Reaction times and network delay per phone are logged after every round (lines starting with ⏱).

**Changes from the spec:** the box at the top of `SPEC-sewer-slap.md`.

**Tested:** 70 tests; a full game over real sockets with 3 fake phones; the Hot Wire browser test, because its clock changed.

**Not tested:** anything on real phones. The King's health and the pop speed are tuned with bots only.

**How to test:** `npm test`. There is nothing to see yet: the picker still says "coming soon".

**Next, Phase 2 (screens and sound).** What the server sends:
- `room:state`: `ring`, `ringDone`, `roundType` (normal, mayhem, sudden), `contenders`, `pops`, `king`, `result` (on the break), `end`.
- `player:private`: `left`, `right`, `frozenUntil`.
- `sewer:pop` { n, id, kind, at, window }, 2.2 s ahead. The rumble starts 1.2 s before `at`. `at` is server time: use `serverNow()`.
- `sewer:hit` { n, id, kind, by, r, stolen, points, king, scores } (`king.knockedOutBy` gets +3, already in `scores`), `sewer:gone` { n, id, why: escaped or stuck }, `sewer:freeze` { from, until } (one phone).

What phones send: `player:ringTap`, `player:redoRing` (host; ring setup or break), and `player:slap` / `player:yank` { n, r }. `r` is ms from when the phone showed the pop to the tap, below 0 for a slap during the rumble.

## 2026-12-22: Phase 0, the engine, with Hot Wire on it

**Done**
- **Engine** (`server/engine/Room.js`, `server/index.js`): rooms, QR join, rejoin, host on a phone, picker, big red button, countdown, pause, hidden timers, private views, late joiners, dev bots.
- **TV** (`client/src/tv`) and **phone** (`client/src/play`), in the arcade emergency look.
- **Hot Wire** (`server/modes/hot-wire.js`, `client/src/hotwire`), copied from the earlier project. Rules unchanged.
- Specs for Hot Wire and Mayday are in `docs/`. Sewer Slap and Don't Move aren't here yet; the picker shows them as coming soon.

**Changes from the plan**
- Hot Wire is the first real game, so no throwaway test game.
- No "+30 s" button: nothing in this pack needs it yet.
- Hot Wire's music stayed behind (it was a stand-in). There is no lobby music yet.

**Not tested: needs real phones**
- iPhone: does the screen stay on for a whole game? Is there sound with the silent switch on?
- Android: vibration.
- TV browsers other than Chrome.

**How to test**
```
npm run install-all && npm run build-client
npm test
PORT=3047 node server/index.js            # then, in another terminal:
node test/qa-browser.mjs http://<LAN IP>:3047 /tmp/pb-shots    # about 5 minutes, saves screenshots
```
**Playing alone:** open `/tv?dev=1`, join with your phone, tap the crown, add bots.

**Next:** play it on real phones, then Sewer Slap.

### Adding a game
1. Server rules in `server/modes/<game>.js`, listed in `server/modes/index.js`.
2. Screens in `client/src/<game>/`, listed in `client/src/games.jsx` (replace the `soon` entry).
3. A test that no secret reaches the TV or the wrong phone.

# Build log

Newest first.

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

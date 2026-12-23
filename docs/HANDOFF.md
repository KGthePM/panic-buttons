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
We're continuing Panic Buttons in this repo.
First: Mayday (Phases 1 and 2) is on the local branch mayday-phase-2. If main doesn't have
client/src/mayday/ yet, merge that branch into main. The docs on main are old until then.
Then read docs/HANDOFF.md, docs/BUILD-LOG.md and section 2 (pack rules) of
docs/PLAN-panic-buttons.md. All four games are playable.
Next: polish, using what we noticed on real phones. Here is what we noticed: ...
```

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
- No lobby music yet. The plan wants a short loop per game.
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

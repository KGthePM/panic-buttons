# Panic Buttons: handoff

Updated Dec 22, 2026. Start here in a new chat. Update this file at the end of every session.

## Progress

| Step | Status | Spec |
|---|---|---|
| Phase 0: engine | Done | `PLAN-panic-buttons.md` |
| Hot Wire | Playable, copied from the earlier project. **Not yet tried on real phones in this version** | `SPEC-hot-wire.md` (section 10 wins) |
| **Sewer Slap** | **Next.** Not started | **Missing: the owner needs to send it** |
| Don't Move | Not started. Reuses Sewer Slap's clock sync | Missing: the owner needs to send it |
| Mayday | Not started. Biggest, so it goes last | `SPEC-mayday.md` (the box at the top wins) |

## Prompt for the next chat

```
We're continuing Panic Buttons in this repo. Read docs/HANDOFF.md first,
then docs/BUILD-LOG.md and section 2 (pack rules) of docs/PLAN-panic-buttons.md.
Next game: Sewer Slap. The spec is attached: save it as docs/SPEC-sewer-slap.md.
Review it for gaps and tell me what you'd change, keep it simple, then build Phase 1.

My notes from playing Hot Wire: (add any, or delete this line)
```

## What Sewer Slap adds to the engine
- **Ring order:** who sits next to whom, with neighbor helpers.
- **Clock sync:** "show this at time T" on every phone, and fair reaction-time checks. `client/src/server-clock.js` is only a rough offset from the last room update, so it needs real sync.

## Decided
- Name Panic Buttons, port 3003, arcade emergency look.
- Order: Sewer Slap, Don't Move, Mayday.
- The host runs everything from their phone. The TV only watches.
- The owner wants games kept simple: fix real gaps, don't add mechanics. Mayday stays as written plus "the burning station's player yells for the Firefighter".

## Waiting on the owner
- [ ] Send the Sewer Slap and Don't Move specs.
- [ ] Play Hot Wire on real phones. iPhone: does the screen stay on, and is there sound with the silent switch on? Android: does it buzz?
- [ ] If phones can't load the page: `sudo ufw allow 3003/tcp`.

## Loose ends
- No lobby music yet. The plan wants a short loop per game.
- The server doesn't restart after a reboot (no service set up).
- Git is local only, nothing is pushed.
- The `qa-browser.mjs` run has only been done in Chrome.

## Running it
```
npm run build-client                     # after any change in client/
node server/index.js                     # port 3003; a restart closes every room
npm test                                 # 51 pass
```
- TV: `http://<PC address>:3003/tv`. Alone: add `?dev=1`, join by phone, tap the crown, add bots.
- Test on a spare port (`PORT=3047`), not 3003.
- The browser test and how to add a game are in `BUILD-LOG.md`.

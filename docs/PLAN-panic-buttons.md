# Panic Buttons: Pack Plan

Panic Buttons is a second party pack, built as its own project, separate from the earlier project. The earlier project is about lying to each other. Panic Buttons is loud, physical and fast: tapping, holding, slapping and yelling, with almost no reading or typing.

Name: Panic Buttons, for now (Dec 22). Easy to change later.

> **Changes since this was written (Dec 22)**
> - Hot Wire was copied from the earlier project, not rebuilt, and is the engine's first real game. There is no throwaway test game.
> - Wake Lock needs HTTPS, which we don't use. Phones play a tiny silent video instead.

---

## 1. The games

| # | Game | Type | Players | One line | Spec |
|---|---|---|---|---|---|
| 1 | **Hot Wire** | Competitive, elimination | 3-10 | A live wire hops phone to phone. Repeat a color pattern to pass it before the hidden fuse blows. | specs/SPEC-hot-wire.md |
| 2 | **Sewer Slap** | Competitive | 3-8 | Phones face up in a ring are manholes. Slap the sewer folk on yours, steal from your neighbors, end with Manhole Mayhem. | specs/SPEC-sewer-slap.md |
| 3 | **Don't Move** | Competitive, Sudden Death final | 3-10 | Hold to run at the Night Watchman. Let go before it turns. | specs/SPEC-dont-move.md |
| 4 | **Mayday** | Co-op | 3-8 | Crew a sinking ship. Every phone is a station, and every fix needs two people talking. | specs/SPEC-mayday.md |

Hot Wire is the headliner. The owner playtested an early version (built in the earlier project) on Dec 22 and it's fun. It gets rebuilt fresh in this project.

A good night: Hot Wire to warm up, Sewer Slap for chaos, Mayday to pull the room together, Don't Move as the tense finale.

## 2. Pack rules

These hold for every game in the pack, now and later.

- **Touch, screen and sound only.** No tilt, shake or other motion controls. Those need HTTPS and an Allow tap on iPhone, and setup friction kills the mood.
- **Every phone works the moment it scans the QR.** No app, no sign-in, no settings.
- **You only touch your own phone.** Phones can't tell whose hand touched them, and people don't want others slapping their phone.
- **No reading under pressure.** Colors always come with shapes. Words on screen are one or two at most.
- **The TV is the show.** It tells the story and shows what's happening, but private info (codes, wave sides, fuse length) never appears on it.
- **Nobody sits out bored.** Players who are out get a role: Sparks in Hot Wire, Spotters in Don't Move.
- **No AI or LLM in the games.** Same as the earlier project; the box is CPU-only.
- **Original art and characters only.** Don't copy any show, meme image or other game's look.
- **iPhones can't vibrate from the web.** Use sound and screen flashes for every alert. Vibration is an Android-only extra.

## 3. How it's built

### Its own project, separate from the earlier project
Dec 22: own folder, own engine, own game page. Nothing is shared with the earlier project.

- **Folder:** its own folder, with its own git repo **[default]**.
- **Port:** 3003 **[default]**, so it can run next to the earlier project (3002) without clashing.
- **Game page:** its own address and its own TV page. The TV opens on the Panic Buttons game picker.
- **Engine:** its own server and client code. No imports from the earlier project, and no shared files.
- **Stack:** Node, Express, Socket.IO, React and Vite, the same tools as the earlier project, since they already work on this box.
- **Docs:** `docs/` inside the new folder holds this plan, the four specs and `BUILD-LOG.md`.

### Learning from the earlier project
The earlier project already solved a lot: QR join, rejoin after a screen lock, private views, the review fixes. Phase 0 starts by reading that project, read-only, and writing down what to keep and what to do better. Ideas and patterns carry over; code is written fresh in the new folder (or copied over once and then owned here, never linked).

Known lessons to carry over from the earlier project:
- Crash safety: wrap every socket handler and timer in try/catch, so one bug can't kill every room.
- Use `randomBytes` from `node:crypto`, not `globalThis.crypto`, and set `"engines": {"node": ">=20"}` (the box's /usr/bin/node is 18).
- Phones save the room code they actually joined, so rejoin works after a screen lock.
- The host page must always open on the game picker, never stuck on the last game played.
- Host controls belong on the host's phone, not on the TV.
- Big TV text, a strong timer, player colors and suspense on reveals (from the UI review).

### Engine pieces, and which phase adds them

| Piece | Added by |
|---|---|
| Rooms, QR join, rejoin, host controls on the host's phone, game picker, private views, crash safety | Phase 0 |
| Sound unlock ("Tap to arm"), Screen Wake Lock, lobby big red button | Phase 0 |
| Fast small events, hidden server timers, lives, out-player roles | Hot Wire |
| Ring order (seating) with neighbor helpers | Sewer Slap |
| Clock sync and scheduled "show at time T" events, reaction-time checks | Sewer Slap |
| Press-and-release with timestamps | Don't Move |
| Roles by player count, problem queue, shared resource meter | Mayday |

### Build order
1. **Phase 0: the engine** (one or two sessions, below).
2. **Hot Wire** (3 sessions). Rebuilt fresh here, using the earlier version only as a reference.
3. **Sewer Slap** (3 sessions). Adds ring order and clock sync.
4. **Don't Move** (3 sessions). Reuses clock sync.
5. **Mayday** (3 sessions). Biggest game, so it goes last.

### How every build session works
- One fresh session per phase.
- Start by reading `docs/BUILD-LOG.md` and the game's spec.
- End by adding a dated BUILD-LOG entry: what's done, what's left, changes from the spec and why, how to test it. Commit. Don't push or deploy.
- Never change anything in the earlier project. Read it only.
- Run every game's tests before committing.

### Phase 0: The Panic Buttons engine
**Done when:** the TV page on port 3003 shows the Panic Buttons lobby, phones join by QR and rejoin after a screen lock, the host can pick a game from their phone (one test game is enough), and the earlier project still runs untouched on 3002.

```
We're starting a second party pack called Panic Buttons. It's a separate project from the earlier project: its own folder, its own engine, its own game page. Nothing shared.
Read docs/PLAN-panic-buttons.md first (save the plan and the four specs into `docs/` if they aren't there yet).
This session is Phase 0 only: the engine. No real games yet.
1. Research: read the earlier project read-only. Don't change anything there. Write a lessons file: what worked (join, rejoin, private views, styling), what broke and how it was fixed, and what to do better here. Include the lessons already listed in the plan.
2. Build the engine in this repo with its own git repo, Node/Express/Socket.IO + React/Vite, port 3003, "engines" node >=20. Write code fresh here; copy a file over only if it's clearly better than starting new, and then it belongs to this project. No imports from the the earlier project folder.
3. Engine features: rooms, QR join, rejoin by token, host controls on the host's phone (not the TV), game picker, private per-player views, crash-safe socket handlers and timers, sound unlock ("Tap to arm"), Screen Wake Lock, and the big red button lobby (everyone smashes it to say ready). The host page always opens on the game picker.
4. Add one tiny test game (for example, "tap when the screen turns green") to prove the engine works end to end.
5. Start it on 3003 alongside the earlier project on 3002, and check both run.
Write tests, commit, start docs/BUILD-LOG.md with a first entry, and stop. Report to the owner with the address to open.
```

Files to give the builder for this pack: this plan as `docs/PLAN-panic-buttons.md`, and the four specs into `docs/` with their current names.

## 4. Look and feel

The earlier project leans glitchy and suspicious. Panic Buttons should feel like an arcade emergency.

- **Colors:** hazard red, warning yellow and black, with bright player colors on top.
- **Lobby:** one giant red button on the TV. Each phone shows the same button, and everyone smashes it to say they're ready. Game starts when all are pressed.
- **Type:** big, chunky, rounded. Readable from the couch and at a glance on a phone.
- **Sound:** alarms, boings and big hits. Every game gets a short, punchy lobby loop.
- **Each game keeps its own world** (wire grid, sewer street, night street, stormy sea) inside the pack's frame and colors.

## 5. Testing

- After each game's Phase 3, play it on a real game night before starting the next game.
- Use the same loop as the usual playtest plan: play, write down what felt off, give the builder a short fix list, play again.
- Things to watch for in this pack: phones going to sleep, sound not playing, slow phones in timing games, and phones sliding off the table in Sewer Slap.

## 6. Ideas parked for later

- **Bluff Call:** a new take on BS, with private hands on each phone and a Call It button. The owner liked it ("sounds good and easy").
- **Chain Reaction:** a light races around the ring of phones; tap as it passes. Co-op warm-up.
- **Tug Line:** two teams tap to pull a rope, with one sabotage each.
- **Ring Out:** bump each other off a shrinking platform with a thumb joystick.
- **Jam Session, Laser Gates, Hide the Signal:** co-op ideas from the Dec 22 brainstorm.
- **Minigame board:** a Mario Party-style board between rounds. The owner said maybe in its own channel later.
- **Dropped:** All Tilt and Pop Top (motion), Knot (not practical).

## 7. Open decisions for the owner

1. Final pack name: keep Panic Buttons, or rename before launch?
2. Folder and port: this repo on port 3003 (defaults), or somewhere else?
3. Hot Wire in the earlier project: leave it there for now, or remove it once the Panic Buttons version works?
4. Build order after Phase 0 and Hot Wire: Sewer Slap first (my pick, it adds the timing tools), or Mayday first?
5. Look: the arcade emergency style above, or something else?
6. Each spec's own open questions (5 per game) still have defaults the builder will use until you change them.

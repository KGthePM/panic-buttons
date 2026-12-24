# Panic Buttons

A loud, fast party game pack for 3 to 10 players. One TV, everyone's phone, no app to install.

The TV shows the game, each phone is a controller, and everything runs on one computer on your own wifi.

## The games

| Game | Players | What you do |
|---|---|---|
| Hot Wire | 3 to 10 | Pass the live wire before it blows. Nobody can see the fuse. |
| Sewer Slap | 3 to 8 | Your phone is a manhole. Slap whatever pops up. |
| Mayday | 3 to 8 | One sinking ship, one loud crew. Win or sink together. |
| Don't Move | 3 to 10 | Hold to run at the Watchman. Let go before it turns. |
| Last Rocket Out | 3 to 10 | Tap a rock when the lava calms. There's always one too few. |
| High Moon | 3 to 10 | A quick draw with cowboy aliens. Wait for the bell. |

There are also bots to fill empty seats, and a radio with eight stations and its own DJs.

## Running it

You need [Node.js](https://nodejs.org) 20 or newer.

```
npm run install-all
npm start            # builds the pages, then serves port 3003
```

1. Open `http://localhost:3003/tv` on the computer connected to the TV.
2. Scan the code with a phone on the same wifi.
3. The first phone in is the host and picks the game. The computer showing the TV page can host too: move the mouse and click the crown.

Set `PORT` to use another port. If phones can't connect, check that your firewall allows it.

The server is plain HTTP and made for a home network. Don't expose it to the internet.

## Working on it

```
npm test             # rules, bots and server state
```

| Folder | What's in it |
|---|---|
| `server/` | The game engine, and each game's rules in `server/modes/` |
| `client/` | The TV and phone pages (React and Vite) |
| `test/` | Unit tests, plus `qa-*.mjs` browser runs that need Chrome |
| `scripts/` | Game balance simulators and the DJ voice renderer |
| `docs/` | Specs, plans and the build log. Start with `docs/HANDOFF.md` |

The DJ lines are recorded ahead of time with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) text to speech. Nothing uses AI while you play.

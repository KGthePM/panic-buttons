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

1. Install [Node.js](https://nodejs.org) 20 or newer (the LTS version).
2. Get the game: `git clone https://github.com/KGthePM/panic-buttons.git`, or [download the zip](https://github.com/KGthePM/panic-buttons/archive/refs/heads/main.zip) and unzip it. Only a git copy can update itself.
3. Start it:

| Computer | How |
|---|---|
| Windows | Double-click `Start-Windows.bat` |
| Mac | Double-click `Start-Mac.command`. If the Mac blocks it, allow it in System Settings, Privacy & Security |
| Linux | Run `./Start-Linux.sh`. To add it to your app menu, run `./Start-Linux.sh --shortcut` once |

The first start takes a minute and needs internet. After that it works without. If there's a new version, it asks before updating. [What's new](CHANGELOG.md)

Then, to play:

1. The TV page opens by itself, at `http://localhost:3003/tv`. Put it on the TV.
2. Scan the code with a phone on the same wifi.
3. The first phone in is the host and picks the game. The computer showing the TV page can host too: move the mouse and click the crown.

Set `PORT` to use another port. If phones can't connect, check that your firewall allows it.

### Away from home: bar mode

Players join on their own cell data, with no shared wifi. The computer needs internet (venue wifi or a phone hotspot) and [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), Cloudflare's free tunnel program. No account needed.

Start the game as usual and click **Bar mode** on the TV page. The code on the TV points at the public address once it's ready. Click it again to close the address; stopping the game closes it too. Add `--bar` to the start command to have it on from the start.

The free address is new each time you start. To keep one address, make a named tunnel in Cloudflare (needs your own domain) that points at `http://localhost:3003`, then set `TUNNEL_TOKEN` and `PUBLIC_URL=https://your.address` before you start the game.

Anyone with the link can try to join while it runs. They can't open rooms of their own: the TV page only works on your own network. The server itself is plain HTTP, so don't open its port to the internet any other way.

## Working on it

```
npm run install-all
npm start            # builds the pages, then serves port 3003
npm test             # rules, bots and server state
```

**A new version:** run `npm version minor --no-git-tag-version` (or `patch` for a small fix), add it to the top of `CHANGELOG.md`, and push to `main`. Players are only offered an update when that number goes up.

| Folder | What's in it |
|---|---|
| `server/` | The game engine, and each game's rules in `server/modes/` |
| `client/` | The TV and phone pages (React and Vite) |
| `test/` | Unit tests, plus `qa-*.mjs` browser runs that need Chrome |
| `scripts/` | Game balance simulators, the DJ voice renderer and the launcher |
| `docs/` | Specs, plans and the build log. Start with `docs/HANDOFF.md` |

The DJ lines are recorded ahead of time with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) text to speech. Nothing uses AI while you play.

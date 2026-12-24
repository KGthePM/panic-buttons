# Panic Buttons

**A loud, fast party game pack for 3 to 10 players. One TV, everyone's phone, no app to install.**

![Four of the games, each on the TV and on a player's phone](docs/images/play.gif)

The TV shows the game and each phone is a controller. Players scan a code and they're in. It all runs on one computer, on your own wifi: free, with no accounts and no ads.

**[Install](#install)** · **[Play](#play)** · **[The games](#the-games)** · **[Bar mode](#away-from-home-bar-mode)** · **[Camping mode](#no-internet-at-all-camping-mode)** · **[What's new](CHANGELOG.md)**

## Install

You need [Node.js](https://nodejs.org) 20 or newer (the LTS version) and [Git](https://git-scm.com/downloads). Then paste one line into a terminal. It downloads the game, sets it up and opens it.

**Windows** (in PowerShell)
```powershell
git clone https://github.com/KGthePM/panic-buttons.git; cd panic-buttons; .\Start-Windows.bat
```

**Mac**
```bash
git clone https://github.com/KGthePM/panic-buttons.git && cd panic-buttons && ./Start-Mac.command
```

**Linux**
```bash
git clone https://github.com/KGthePM/panic-buttons.git && cd panic-buttons && ./Start-Linux.sh
```

**Next time,** open the `panic-buttons` folder and double-click `Start-Windows.bat` or `Start-Mac.command`. On Linux run `./Start-Linux.sh`, or run `./Start-Linux.sh --shortcut` once to add the game to your app menu.

- **Updates:** when there's a new version, the game asks if you want it when it starts.
- **No internet?** Only the first start and updates need it.
- **No Git?** [Download the zip](https://github.com/KGthePM/panic-buttons/archive/refs/heads/main.zip), unzip it and double-click the start file. It tells you about new versions, but you download them yourself. If a Mac blocks the file, allow it in System Settings, Privacy & Security.

## Play

![The TV page, with the code to scan and the six games](docs/images/tv.jpg)

1. The TV page opens by itself, at `http://localhost:3003/tv`. Put it on the TV, move the mouse and click the full screen button in the corner.
2. Everyone scans the code with a phone on the same wifi.
3. The first phone in is the host and picks the game. The computer showing the TV page can host too: move the mouse and click the crown.

Not enough people? Add bots. There's also a radio with eight stations and its own DJs, five of the games have hosts who won't stop talking, and Lily runs the lobby.

**Phones can't connect?** Check that they're on the same wifi and that your firewall allows port 3003. To use another port, set `PORT` before you start.

## The games

| | |
|---|---|
| ![Hot Wire on the TV](docs/images/hot-wire.jpg)<br>**Hot Wire**, 3 to 10 players<br>Pass the live wire before it blows. Nobody can see the fuse. | ![Sewer Slap on the TV](docs/images/sewer-slap.jpg)<br>**Sewer Slap**, 3 to 8 players<br>Your phone is a manhole. Slap whatever pops up. |
| ![Mayday on the TV](docs/images/mayday.jpg)<br>**Mayday**, 3 to 8 players<br>One sinking ship, one loud crew. Win or sink together. | ![Don't Move on the TV](docs/images/dont-move.jpg)<br>**Don't Move**, 3 to 10 players<br>Hold to run at the Watchman. Let go before it turns. |
| ![Last Rocket Out on the TV](docs/images/last-rocket-out.jpg)<br>**Last Rocket Out**, 3 to 10 players<br>Tap a rock when the lava calms. There's always one too few. | ![High Moon on the TV](docs/images/high-moon.jpg)<br>**High Moon**, 3 to 10 players<br>A quick draw with cowboy aliens. Wait for the bell. |

### Away from home: bar mode

Players join on their own cell data, with no shared wifi. The computer needs internet (venue wifi or a phone hotspot) and [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), Cloudflare's free tunnel program. No account needed.

Start the game as usual and click **Bar mode** on the TV page. The code on the TV points at the public address once it's ready. Click it again to close the address; stopping the game closes it too. Add `--bar` to the start command to have it on from the start.

The free address is new each time you start. To keep one address, make a named tunnel in Cloudflare (needs your own domain) that points at `http://localhost:3003`, then set `TUNNEL_TOKEN` and `PUBLIC_URL=https://your.address` before you start the game.

Anyone with the link can try to join while it runs. They can't open rooms of their own: the TV page only works on your own network. The server itself is plain HTTP, so don't open its port to the internet any other way.

### No internet at all: camping mode

The computer makes its own wifi, so you can play in a tent with no signal. For now this needs Linux with NetworkManager (Ubuntu, Mint, Fedora and most others) and a wifi card that can host.

1. **At home,** start the game once after every update: that part needs internet.
2. **At the camp,** start the game and click **Camping mode** on the TV page, twice. The computer goes offline while it's on.
3. **On each phone,** turn airplane mode on and then wifi back on. Scan the first code to join the wifi and the second to join the game. If the phone says there's no internet, stay connected.

Click it again, or stop the game, to go back to your normal wifi. The wifi's name and password stay the same, so phones know it next time.

**Phones join the wifi but the game won't open?** The computer's firewall is probably blocking port 3003. With `ufw`: `sudo ufw allow 3003/tcp`.

**On Windows or Mac,** any wifi works, even one without internet, like a small travel router. Connect the computer and the phones to it and play as usual.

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

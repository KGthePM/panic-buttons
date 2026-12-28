# Panic Buttons

**A loud, fast party game pack for 3 to 10 players. One TV, everyone's phone, no app to install.**

![Four of the games, each on the TV and on a player's phone](docs/images/play.gif)

The TV shows the game and each phone is a controller. Players scan a code and they're in. Ten games, a cast of hosts who can't behave, and a radio with its own soap opera. It all runs on one computer, on your own wifi: free, with no accounts and no ads.

**[Try it in your browser: buttons.pinecomputenj.com](https://buttons.pinecomputenj.com)**. Press the big red button, play a tiny version of every game, and turn the radio dial.

**[Install](#install)** · **[Play](#play)** · **[The games](#the-games)** · **[The hosts](#the-hosts)** · **[The radio](#the-radio)** · **[Bar mode](#away-from-home-bar-mode)** · **[Camping mode](#no-internet-at-all-camping-mode)** · **[What's new](CHANGELOG.md)**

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

![The TV page, with the code to scan, the ten games and the radio](docs/images/tv.jpg)

1. The TV page opens by itself, at `http://localhost:3003/tv`. Put it on the TV, move the mouse and click the full screen button in the corner.
2. Everyone scans the code with a phone on the same wifi.
3. The first phone in is the host and picks the game. The computer showing the TV page can host too: move the mouse and click the crown.

**Total Panic** is the tournament: the big red button on the game list. Play 3 games or all of them, collect points in each, and the last one counts double. Then everybody faints, one by one, until only one is left: the one who is Panic Proof.

**Team Panic** is the other red button: any game, or a whole Total Panic, in two teams. Pick captains, shuffle, or play Humans vs Bots. Everybody wears their team's cape and badge. You can still zap your own teammate, so look before you shoot.

Not enough people? Add bots, in every game but Mayday, Ugga Ugga and This UFO Will Blow: those are all about shouting at each other. As Lily at the door puts it: "No friends, no feelings, and no plans for tomorrow. It'll fit right in."

**Phones can't connect?** Check that they're on the same wifi and that your firewall allows port 3003. To use another port, set `PORT` before you start.

## The games

| | |
|---|---|
| ![Hot Wire on the TV](docs/images/hot-wire.jpg)<br>**Hot Wire**, 3 to 10 players<br>Pass the live wire before it blows. Nobody can see the fuse.<br>*Hosts: Lefty, The Other Lefty and Roxy Fuse* | ![Sewer Slap on the TV](docs/images/sewer-slap.jpg)<br>**Sewer Slap**, 3 to 8 players<br>Your phone is a manhole. Slap whatever pops up.<br>*Hosts: Kiki Pop, Tank and Nell* |
| ![Don't Move on the TV](docs/images/dont-move.jpg)<br>**Don't Move**, 3 to 10 players<br>Hold to run at the Watchman. Let go before it turns.<br>*Hosts: Nell, Tank and Sebastian Smooth* | ![High Moon on the TV](docs/images/high-moon.jpg)<br>**High Moon**, 3 to 10 players<br>A quick draw with cowboy aliens. Wait for the bell.<br>*Hosts: Tank, Ruby Nightcap and Dante Sparks* |
| ![Last Rocket Out on the TV](docs/images/last-rocket-out.jpg)<br>**Last Rocket Out**, 3 to 10 players<br>Tap a rock when the lava calms. There's always one too few.<br>*Hosts: Sunny Burns, Miles Overdue and Sebastian Smooth* | ![Mayday on the TV](docs/images/mayday.jpg)<br>**Mayday**, 3 to 8 players<br>One sinking ship, one loud crew. Win or sink together.<br>*Hosts: Miles Overdue, the Speaking Clock and Lily. In a storm, you do the shouting.* |
| ![Ugga Ugga on the TV](docs/images/ugga-ugga.jpg)<br>**Ugga Ugga**, 3 to 10 players<br>Space cavemen run home from a T. rex. Yell the cave word, somebody has the button.<br>*Hosts: Professor Nigel Fossil, Brenda the T. rex and Nigel's dad. While you run, you do the grunting.* | ![This UFO Will Blow on the TV](docs/images/ufo.jpg)<br>**This UFO Will Blow**, 3 to 10 players<br>Somebody pressed DO NOT PRESS. Your phone is a machine: fix the ship together and fly it home.<br>*Hosts: Pamela, the ship's computer, Dante Sparks in a jar and Brisket the cow. While you work, you do the yelling.* |
| ![Space Customs on the TV](docs/images/space-customs.jpg)<br>**Space Customs**, 3 to 10 players<br>Smuggle a space cow past your friends and lie to their faces. Everybody gets to be the inspector.<br>*Hosts: Officer Beep, Dot from the sock stall and Slippery Pete, from his cell. At the gate, you do the lying.* | ![Crater Crashers on the TV](docs/images/crater-crashers.jpg)<br>**Crater Crashers**, 3 to 10 players<br>Race moon buggies over three tracks. Jump the craters, and drop a meteor on whoever is winning.<br>*Hosts: Polly Clause, Commander Parker and Udo the farmer, live on Moon Sports 9.* |

## The hosts

They explain the rules, badly. They watch you play, and they have opinions. They also have exes, grudges and a stolen boat, and it all carries over from game to game.

| | |
|---|---|
| ![High Moon: Tank shouts "Hey, look, a duck!", Sam zaps too early and ends up in a jar](docs/images/host-duck.gif)<br>**Tank** saw a duck. Sam paid for it. | ![Hot Wire: Lefty finally remembers rule three, and the bomb goes off before he can say it](docs/images/host-rule-three.gif)<br>**Lefty** remembers rule three. Almost. |
| ![Sewer Slap: Tank, stuck in a manhole with a bowl, says: I brought them soup. Then I ate the soup. Now I don't fit.](docs/images/host-tank.jpg)<br>**Tank** again. He's in there for the whole game. | ![Last Rocket Out: Miles stands on a rock in space with his suitcase and says: They always say that.](docs/images/host-miles.jpg)<br>**Miles Overdue** has just missed the last rocket. |

And at the door is **Lily**, who runs the lobby and would like her boat back:

> **Lily:** Ruby, I want my boat back.<br>
> **Ruby Nightcap:** I won it at cards, darling. Fair and square.<br>
> **Lily:** I was seasick!<br>
> **Ruby Nightcap:** We were in a car park.

Everything they say is also on the screen, so it works in a loud room. Had enough? "Turn DJs off" sends them all home.

## The radio

Tuned from the host's phone, or with a mouse on the TV: point at the radio and it turns into its own controls.

**FM** has nine stations. They have their own DJs, their own callers and stories that go on one part at a time.

| Station | | On air |
|---|---|---|
| **Primal FM** | 86.5 | Professor Nigel Fossil has lost his bag. Somebody very large has found it. |
| **Cold Sweat** | 88.1 | Two retired bomb experts called Lefty. Each says he's the real one. |
| **Tick Tock FM** | 91.5 | Miles Overdue is on his way to the beach. He has been for a while. |
| **Last Call Lounge** | 94.3 | Ruby Nightcap, strong drinks, and a boat that used to be Lily's. |
| **Sugar Rush** | 97.7 | Kiki Pop has had nine sodas and is dating a vending machine. |
| **Easy Does It** | 100.3 | Sebastian Smooth is writing a love letter. Kiki ate it. |
| **Heavy Boots** | 102.9 | Tank and a duck in a tiny hat. |
| **Night Shift** | 105.5 | Nell has a caller who only breathes. She likes him. |
| **Sunburn FM** | 108.1 | Sunny Burns rented a planet for the weekend. There's a scratch on it. |

Still playing after midnight? Then the DJs get a little more honest.

**AM** is songs about panic buttons: the theme song, Panic Rock (an anthem), Don't Press Me (a telenovela), Panic Slide (a dance), Panic Proof (disco) and Big Red Button (a shanty). Nobody talks over them. A game always starts on FM, so its hosts get their say.

## More ways to play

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

The hosts' and DJs' lines, more than 1,100 of them, are recorded ahead of time with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) and [Pocket TTS](https://github.com/kyutai-labs/pocket-tts), text to speech. Nothing uses AI while you play.

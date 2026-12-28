# Game hosts: how we do them

The radio DJs also host the games: an intro, quips about what just happened, a line in the breaks. Don't Move was the first (Dec 24, 2026) and the owner loved it. This is the recipe for the next one.

## What worked
- **Audition before building.** Write too many lines, record them all, and let the owner listen on a page with a Cut button. Only then wire it in.
- **A demo round at the top of that page:** the lines over the game's real sounds. It shows the timing better than any list.
- **Lines that play into the game win.** "You won, and you got caught the most. You weren't racing. You were dating." beats any "Busted." The owner: fewer throwaways, more of the clever ones.
- **A small cast per game** (the whole pack's cast grows, see Next). One host with a clear character and one or two guests who want something different: Nell enjoys it, Tank is scared, Sebastian flirts. Not every DJ in every game.
- **Running jokes** (Tank keeps giving the robot presents) and short conversations with the punchline last.
- **Quiet is part of it.** Not every moment gets a line, so people look forward to the next one. That's the radio's secret too.

## Writing the lines
- Look at the game first: what does the host see? (The Watchman has one eye, no mouth and arms that don't move. Three jokes came from that.)
- Group them by **moment**, and give each moment that only sometimes happens (a comeback, a mirror save, a tie) its own lines. Those are the ones people talk about.
- The intro has the rules in it: what to do, when to stop, how to win.
- Quips during play: 1 to 2 seconds. Between rounds: up to 7, conversations included.
- No player names, they can't be recorded. Colors can: one line per player color, in the order of `PLAYER_COLORS`.
- No words that sound like an instruction in the game (run, hold, let go). A test checks this for Don't Move.
- Nothing that depends on a number or a setting that can change.

## Steps
1. Lines in `scripts/dj_script.json`, under `games`, by moment.
2. `python3 scripts/render_djs.py --game <id> --out DIR/clips`. 5 minutes, up to 20 when the PC is busy: run it in the background.
3. The demo round: adapt `scripts/host-audition/scene.mjs` (or `scene-hot-wire.mjs`), then the page with `scripts/host-audition/build.py`. Publish it as a private artifact.
4. The owner cuts lines. Trim, and add lines for situations that turned up.
5. `python3 scripts/render_djs.py --game <id>`: into the game, with the captions' timing.
6. Wire it in:
   - Server mode: `INTRO` in `phases`, and `hostWaits` with the phases that wait for the last word (`server/engine/host.js`). `roundData` is still empty during the intro: check `onPlayerKicked`.
   - `<game>/host.js`: what a moment is worth. Pure functions, with tests.
   - `<game>/useHost.js`: when to talk.
   - TV: an intro screen, and `<HostCaption>` where it covers nothing.
   - Phones: an intro screen, with "Skip the intro" for the host.
7. `npm test` (`test/host.test.mjs` checks that every line is recorded), and watch one game with bots, with a log of every line and phase.

Don't Move is the example for all of it: `client/src/dontmove/`.

## Rules that must hold
- **Never give away a secret.** Neither by what is said nor by when a line starts or stops. In Don't Move the TV knows of a turn half a second early, so a line only stops when the siren does.
- **Never over a sound people need to hear.**
- **The game waits for a punchline** between rounds, and never during play. The host's Skip cuts the line off.
- **Everything works without sound,** through the captions. "Turn DJs off" turns off the hosts and the intro too.
- **One voice at a time:** the radio DJs wait for the host.

## What Hot Wire added (done Dec 24)
- **Let the game be part of the joke.** The boom cuts the hosts off, and they complain about it. Look for what only this game can do to its hosts.
- **People should crave the next line** (the owner). One reaction per round, and a silent round after one or two with talking. Work out the balance with a quick simulation, then watch a whole game: that's how we saw that the first timing never got anybody cut off.
- **Turn the recordings back into text** (WhisperX) before the audition. It finds the mumbled ones, mostly very short lines.
- **Long lines:** pass `split` to `sayHost` for captions in pieces.
- `client/src/hotwire/host.js` and `useHost.js` are the example for a game with a secret.

## What High Moon added (done Dec 24)
- **The hosts can be part of the game.** In the silence before the bell Tank sees a duck, or Dante can't wait, and that is the fake out. The server decides when (`kind: 'host'`), the TV decides who. When it's Dante, the sheriff zaps him too: he sits in a jar in the corner for the rest of the bounty and talks from inside it.
- **An effect on a voice needs its reason on screen.** On the audition page Dante's jar sounded like a bad, robotic voice until the owner knew he was in a jar. Hence the jar in the corner and "Dante, in a jar" in the captions.
- **Kokoro says a line a little differently every time.** Keep the clips the owner approved, and put those in the game: render for the captions' timing, then copy the approved files over it.
- **Kokoro grades its voices** (VOICES.md on its page). A low grade is no reason to recast somebody who sounds good. Compare by ear first.
- **A replay can wait for a punchline too:** `onHostTalks` in the mode keeps the replay where it was.

## What Last Rocket Out added (done Dec 24)
- **Measure the demo round.** Loudness per second, and the whole mix turned back into text. That's how we found that the rumble clipped and buried the burp lines. The fix was the moment: inside the burp's own short quiet, not after it.
- **Someone the players never see can be a character.** Gary the volcano has no lines, and most jokes are about him.
- **A host can be on screen** as part of the joke: Miles comes running as the rocket leaves, then floats where the planet was.
- `client/src/rocket/host.js` and `useHost.js` are the shortest example to copy from.

## What Sewer Slap added (done Dec 24)
- **A little soap opera.** The hosts have history: Nell used to date the Sewer King, Kiki is doing community service for slapping Officer Kevin, Tank is stuck in a manhole. Each line works alone, and together they tell a story. The owner: "straight up hilarious", "addicted".
- **A host who lives in the scene all game long.** Tank sits between the lids and moves his mouth when he talks. The bonk on his head gets the break screen to himself, after the replay.
- **The screen must fit the line.** Tank is stuck until the one line where he gets out; standing there free made the other lines wrong.
- **Rules that differ per setting get their own intro:** Gentle has no cops.
- **"Ow. Kiki" came out as "how kicky".** Put something else after a cry, and turn every clip back into text.
- `client/src/sewer/host.js` and `useHost.js` are the example for quips on what happens during a round.

## What the lobby added (done Dec 24)
- **Lily is a game show host, not a DJ.** `"clean": true` in `dj_script.json` leaves out the radio sound: she is in the room, Ruby is in the radio, also within one conversation.
- **She runs the door, the DJs own the waiting.** She reacts to people coming in, a bot, the last button, the crown's phone dropping off. Each moment comes at most once between two games, and she lets a DJ finish.
- **One old radio line became a story.** Ruby once won a small boat in a card game. It was Lily's. Look through the DJs' lines for more loose ends like that.
- **Old news is no news:** a welcome that had to wait too long is dropped.
- The long welcome plays once per 12 hours. It says "six games": record it again when that number changes.
- She waits for the first click on the page, because browsers have no sound before that.
- Rules and timing: `client/src/tv/lobby-host.js`, with tests. `useLobbyHost.js` talks.

## What Total Panic and Team Panic added (done Dec 25)
- **Put a feud on two sides.** There were two teams and two rivals, so Lily and Ruby each coach one. Names of players can't be recorded, but names of teams and what somebody has on their head can.
- **Say what happens before the silence, not over it.** One line, then nobody talks while they faint.
- **Give a running joke an ending you have to earn:** Ruby's secret bet comes out only after a Full tournament.
- **Something that happens on the phones too needs a length both know.** The points pick the line, so nothing has to be sent.
- **Check "one of you" with teams.** A whole team can win.
- `client/src/total/show-host.js` and `useShowHost.js` are the example for screens between games.

## What Mayday added (done Dec 26)
- **Make the hosts part of what's already on screen.** The rescue boat was there from the start. Now it's Miles, who is always late, and every joke follows from that.
- **A game about hearing each other gets silent rounds.** Nobody talks during a storm, so the calms and the end carry the whole story.
- **A line that's only sometimes true** is picked by its place in the list (`only`), and a test checks that it's still that line: "four minutes", "not a drop".
- **A phase that waits for a punchline has no fixed length.** The slot machine worked out its start from the end of the calm. Now the server says when it started (`dealtAt`).
- `client/src/mayday/host.js` and `useHost.js` are now the shortest example.

## What Ugga Ugga added (done Dec 26)
- **One prop carries the whole story.** Brenda's handbag was drawn before there was a script. It's Nigel's, his glasses and his phone are in it, and every joke follows from that.
- **Two hosts who can't understand each other.** He only hears roaring. The players hear both, so they know more than either of them.
- **A phone in the bag brings guests in.** That's how Nigel's dad came along, after the owner picked the voices: a voice that's too good to drop can become somebody new.
- **Mouth full means mouth full.** Brenda only has clear lines when nobody is in there. A test checks it.
- **Make room for the caption** when you draw the screens: it covered names on the wall and the museum's sign.
- **Pocket TTS** for new characters: `"engine": "pocket"` in `dj_script.json`. `render_djs.py` leaves those recordings alone, because it can't make them. Record a few takes, turn them back into text to find the bad ones, then listen. It reads some words oddly ("Hiya", and "Tall." on its own), so change the spelling or the line.

## What This UFO Will Blow added (done Dec 26)
- **Look at what's already drawn.** There was a neighbour at his window in the last scene. Now that's Nigel's dad, and his light goes on when he calls about his driveway.
- **A story over a whole evening.** Three lines come in a fixed order, a game apart (`nextGame` and `nextStep` in `host.js`), and the TV remembers how far they are.
- **The hosts are one layer on top** (`Hosts.jsx`), so the screens below don't need to know about them. Give people's names room above the captions.
- **Offer a few voices in full, with one switch for the whole page.** The owner picked Pamela's in minutes.
- **Dante's jar eats very short lines.** "Ten!" was never understood, "A ten!" was.
- **A line about the number of games gets old.** Lily's welcome doesn't have one anymore.

## What Space Customs added (done Dec 27)
- **Look for the empty places.** The jail cell on the TV had nobody in it, so now it has Pete, and everything that gets caught lands on his bed.
- **Let the players know more than the host.** Everybody can tell who the Duchess is, except the one who's looking for her.
- **Test a voice on the word the joke is about.** One voice said "poster" for "toaster", 13 times out of 15.
- **Cast on a page with short scenes** and a voice switch for each character, before there's a script. The owner cast three people in one go, one of them from the leftovers at the bottom.
- **Choose from what's true.** `whatHappened` lists everything that can be said about a round, and a dice roll picks one, rare things first.
- **A phase that waits needs a start time** on the screen, never one worked out from its end.

## What Crater Crashers added (done Dec 28)
- **Pick a show, not only a cast.** Three people on a sports channel nobody watches is a joke before anybody opens their mouth. The frame came from the owner, after a first script that was fine without it.
- **Talking during a game works if it's short and knows when to stop.** One second, a few times a track, and any warning cuts it off.
- **Say what people just saw.** The TV watches the race for them: who was last halfway, who lost it at the flag.
- **Test a made-up word on the voices,** and spell it the way it sounds. The caption keeps the real spelling.

## Next
All ten games have hosts.

**The cast grows with the game** (the owner, Dec 27). There are many more games now and each deserves its own personality. So a new game gets new characters as its leads, with new Pocket TTS voices, and the people we know drop in as guests. Still only a few voices in one game, and still one big story that connects them.

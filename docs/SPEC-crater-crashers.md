# Crater Crashers: Build Spec

A competitive racing mode for Panic Buttons. Alien moon buggies race across the moon in lanes on the TV. Your phone is the wheel: hold gas, jump craters, change lanes and fire items. A simple party kart racer.

Name: Crater Crashers (other names offered: Moon Buggy Grand Prix, Low Gravity Grand Prix, Moon Rush). Lines marked **[default]** are choices the owner can change. Open questions are near the end. **Build phases**, with one prompt per build session, are the last section.

Pack: Panic Buttons. Built on the Panic Buttons engine. Inspired by the feeling of party kart racers; all tracks, items, art and words are our own.

> **Review, Dec 27, before building (this box wins over the text below)**
>
> The owner agreed to these changes on Dec 27. The numbers come from a rough simulation with a guessed speed model and made-up racers, so check them again with the real simulator.
>
> **Agreed changes**
> 1. **A hot engine is faster (section 4).** Top speed grows with heat, up to 30% more just below a stall **[default]**. With the old rule everybody got about 27 s of gas a minute however brave they were: driving at 65 to 95 heat got you 2% further than staying under 30. Now it's about 20%.
> 2. **No jumping all the time (section 4).** After landing you can't jump for 0.6 s **[default]**, and in the air you miss item boxes. Before, a jump was free and cleared everything.
> 3. **Eyes on the TV (sections 2 and 9).** Left thumb: hold GAS. Right thumb, anywhere on the other half: swipe up or down to change lanes, tap to jump. ITEM is its own button. No LANE UP, LANE DOWN or JUMP buttons. The look-ahead strip becomes a short warning for the next thing in your lane.
> 4. **Lanes never fill up (section 4).** Any number of buggies can share a lane, drawn a bit apart. The bump from behind stays. With two to a lane, ten players filled all five and nobody could change.
> 5. **Gas over wifi (section 10).** A holding phone keeps saying it's still there (`player:still`, as in the other games). Presses and releases alone would cut the gas after 0.5 s.
> 6. **A meteor thrown by first place** falls on second.
> 7. **Not the first game with continuous movement (section 11).** Round 4 of This UFO Will Blow already runs 20 times a second, with its own channel to the TV and smoothing there. Start from `server/modes/ufo-fly.js` and `client/src/ufo/TvFly.jsx`.
> 8. **Hosts are Phase 4,** no longer an idea for later.
>
> **Suggested answers to section 13, not confirmed one by one:** keep the name, one straight run, 5 shared lanes, the meteor always goes for first place, Sky cows on.
>
> **From the driving mockup** (Dec 27, 60 simulated races for each line, 6 racers, so 17% wins is fair)
> - **Hot engine:** letting go at 95 heat wins 35%, at 60 heat 15%, at 30 heat 2%. With the old rule all three win about 20%. Holding gas the whole time never wins.
> - **Jumping all the time** wins 8% with the 0.6 s wait and 33% without it.
> - **Help for whoever falls behind [default].** Easy to turn off in the data file: the owner liked the mockup with it on, but wasn't asked again about this rule. Up to 35% more speed, starting 450 behind the leader. Without it about 4 in 10 racers are off the TV at any moment, too many for edge arrows. With it, about 1 in 10. The items alone don't do it.
> - Speeds that gave a 60 s race: 460 a second when cold, a track of 24,500.
>
> **To find out by playing the mockup:** can you drive without looking at the phone? Is riding the heat fun? Is 0.6 s between jumps right? Does the help feel unfair to the leader?

---

## 1. Pitch

"It's a race across the moon. Hold gas, but not too long, or your engine overheats and you stall. Jump the craters. Grab item boxes for a turbo, a space cow to drop behind you, or a meteor that lands on whoever's winning. Three tracks, most points wins."

- **Players:** 3-10. Bots allowed.
- **Length:** about 5 minutes: a Grand Prix of 3 tracks, about 60 s of racing each [default], with standings between.
- **Feel:** shouting at the TV, the leader getting meteored at the line, someone stalling right before the flag.
- **Why it fits the pack:** the heat meter is the same "how far can I push it" nerve as Don't Move, and only you can see it.

## 2. How the phones and TV are used

| Feature | Use | Notes |
|---|---|---|
| Touch | Hold GAS, tap JUMP, LANE UP / LANE DOWN (buttons, or swipe on the phone's empty area), tap ITEM. | No tilt, no motion, no mic, no typing. |
| Screen (phone) | Your engine heat, your place, your item, and a look-ahead strip of your lane. | The heat and the look-ahead are only on your phone. |
| TV | The race: side-scrolling lanes, all buggies, item boxes, craters, cows, meteors, places along the top. | Camera follows the pack (section 9). |
| Sound | Engines, boing on jumps, crunch on craters, moo, meteor whistle, stall sputter. | On the TV. Phones only get a short click on a button press, if Tap to arm is on. |

## 3. Core loop (one track)

1. **Grid (3 s):** buggies line up, one per lane, extras doubled up. 3-2-1-GO on the TV.
2. **Race:** everyone drives to the flag at the end of the track. No laps [default]: one straight run, about 60 s for a normal driver.
3. **Finishing:** places are set as buggies cross the flag. Once the first buggy finishes, the rest get 15 s [default]; anyone still racing then is placed by distance.
4. **Finished players** get one **Sky cow** (section 6) to drop on the racers still going.
5. **Standings** on the TV, then the next track.

## 4. Driving

All numbers live in a data file **[default]**.
- **Gas:** while held, speed climbs toward top speed. Let go and you coast and slow down.
- **Heat:** rises about 34 per second while gas is held, cools about 26 per second when it isn't. At 100 you **stall** for 2 s and drop back to 40 heat. The phone bar goes green, yellow at 55, red at 80, and the phone says "Too hot, let go!".
- **Jump:** about 0.85 s in the air. You float over craters, cows and meteors. No lane changes while in the air. Jumping doesn't cost speed.
- **Lanes:** 5 lanes [default]. A lane change takes about 0.15 s. Up to 2 buggies can share a lane side by side; a buggy that runs into the back of another slows to its speed for a moment (a bump, no spin).
- **Crater:** hitting one on the ground spins you out for 1 s, speed to zero.
- **Look-ahead:** your phone shows the next ~500 m of your lane: craters, cows and item boxes, before the TV camera reaches them.

## 5. Item boxes and items

- Each track has 3 rows of item boxes across all lanes. Drive through one to get an item if you hold none. A box comes back 3 s after it's taken. You can hold one item.
- **Catch-up odds [default]:** first place mostly gets cows and bubbles; the back half mostly gets turbos and meteors. Middle places get any.

| Item | What it does |
|---|---|
| **Turbo** | 2 s at a higher top speed, with no heat gain. |
| **Space cow** | Drops behind you in your lane. Anyone who drives into it on the ground spins out. Cows stay until hit or the track ends. |
| **Meteor** | Falls on whoever is in first place (never on the thrower). The TV shows a red target ring under them and their phone flashes "METEOR! JUMP!" for 1.2 s. If they're on the ground when it lands, they spin out. |
| **Bubble** | Blocks the next spin-out from any cause, then pops. |

## 6. Sky cow (for finished players)

Once you finish, your phone shows the track's lanes. Tap a lane once to drop a cow from the sky a short way ahead of the leading racer still going, in that lane. One per finished player per track. It keeps people involved after they cross the line, the same idea as Spectators in Last Rocket Out.

## 7. Tracks (v1)

Three tracks, played in order. Each is a data file of crater, box and feature positions [default].
1. **Crater Flats:** wide spaced craters, easy. Teaches jumping.
2. **Cow Country:** a moon farm. Some cows start on the track already, and a herd crosses a few lanes once mid-race (the TV warns 2 s early).
3. **The Dark Side:** darker art, more craters, and a meteor shower section where 3 random target rings appear at once for everyone.

## 8. Scoring

- Each track: 10, 6, 4, 3, 2, 1 points by place, 0 after that [default] (same as the other games).
- Grand Prix winner: most points after 3 tracks. Tie: better place on the last track.
- Fun stats at the end: most stalls, most cows hit, most meteors landed, longest jump streak.
- Total Panic: places by Grand Prix points. Team Panic: team points by Average or Sum, as the host picks.

## 8b. Characters and scenery

Reference art: `crater-crashers-art.html` (save it in docs/ beside this spec and open it in a browser). It has the SVG for every buggy, driver, state, item and track; reuse the shapes, don't trace them. Same thick ink outline style as the Total Panic figures (`client/src/total/figures.jsx`), player colors from `PLAYER_COLORS`.
- **Buggies:** four body styles, picked on the phone in the lobby [default: a random one until you pick]. **Dune Hopper** (round, big floaty wheels), **Rocket Sled** (low and long, rocket on the back), **Tin Can** (boxy junkyard truck with tape), **Moon Bug** (beetle shell on four little wheels). Styles are looks only: every buggy drives the same.
- **Drivers:** an alien in the player's color under a glass bubble, with two antennae and the panic item they wear in Total Panic. Faces: grin while racing, flat while stalled, dizzy X eyes while spun out.
- **States on the TV:** racing, turbo (flame out the back), jump (lifted, smaller shadow), stalled (smoke puffs), spun out (tilted, stars), bubble (green ring).
- **Items:** the four icons in the art file, used on the phone's ITEM button and on the TV.
- **Crater Flats:** gray dust lanes, Earth in the sky, a distant ridge, an old lander and planted flags.
- **Cow Country:** pink-purple sky with a small sun and moon, dome barns, a silo, fences, alien cows with antennae on the track.
- **The Dark Side:** near-black sky full of stars and meteor streaks, jagged ridges, glowing blue crystals, red warning beacons, dashed red target rings on the road during the shower.
- Each track's background scrolls slower than the lanes (parallax) so it feels fast.

## 9. Screens

### TV
- Sky band at the top with stars and Earth, moon hills, then the lanes. Finish flag on a crater rim.
- Camera follows the pack: centered between the leader and the last racer, but never so wide that buggies get tiny. A buggy off screen shows as an arrow in its color at the edge with its name.
- Each buggy: player color, alien driver in the same style as the Panic Buttons figures, name under it. Stalled buggies puff smoke, turbo buggies have a flame, bubbles show as a ring.
- Places along the top in order, and a progress bar to the flag.
- Standings screen between tracks; podium at the end.

### Phone
- Top: your color and name, your place.
- Heat bar and its warning line.
- Look-ahead strip of your lane.
- Buttons: a big GAS (hold), JUMP, ITEM (shows the item name and icon), LANE UP, LANE DOWN. Swiping up or down on the empty area also changes lanes.
- After you finish: your place and the Sky cow lane picker.
- Tap to arm and wake lock, as in the other modes.

### Accessibility
- Never by color alone: names under buggies and in the standings. Heat has words as well as color. Buttons at least 44 px, GAS much bigger.

## 10. Fairness and tech
- **Server runs the race** at about 20 updates a second [default] and sends positions to the TV, which smooths them. Phones send only button presses and releases.
- **Inputs count when they arrive.** A tap that arrives late is still used (a jump just goes up a moment later). No reaction-time ranking is needed, so no clock sync.
- **Gas safety:** if a phone stops sending (wifi drop, screen lock), its gas counts as released after 0.5 s and the buggy coasts. It rejoins in place.
- Each phone only gets its own heat and look-ahead. The TV never shows heat.
- **Bots:** hold gas until a heat limit (bold, normal or careful), jump craters ahead with a small chance to miss, dodge cows by changing lanes, use items after a short random wait.

## 11. Engine notes
- Own server mode and client folder, like the other games, so it can be dropped without touching another game.
- This is the pack's first game with continuous movement. Keep the race loop in its own file inside the mode. Don't move it into the engine until a second game needs it.
- Reuse the room, lobby, players, colors, characters, Tap to arm, Total Panic places and Team Panic.
- Log like the others: stalls, crater hits, items used and what they hit, average heat, finishing times.

## 12. Ideas for later (not in v1)
- Host lines: Sunny Burns rented this moon and wants it back without scratches; Miles Overdue is always last.
- Laps on a looping track, or a 4th track picked by vote.
- A radio station for the race.
- Shortcut ramps that only a full-heat jump can clear.

## 13. Open questions for the owner (suggested answers in the box at the top)
1. Keep the name Crater Crashers?
2. One straight run per track [default], or laps?
3. 5 lanes with sharing [default], or one lane per player (up to 10 thin lanes)?
4. Should the meteor always hit first place [default], or a random racer ahead of the thrower?
5. Sky cows for finished players [default on], or do they just watch?

## 14. Build phases (one fresh build session each)

Rules for every phase:
- **Start:** read `docs/HANDOFF.md`, `docs/BUILD-LOG.md` and this spec.
- **End:** add a dated entry to `docs/BUILD-LOG.md` with what's done, what's left, any change from the spec and why, and how to test it. Update `docs/HANDOFF.md`. Commit. Don't push or deploy.
- Stop when the phase's "done when" is met. Don't start the next phase.
- Don't break the other modes. Run their tests before committing.

### Phase 1: Race on the server
**Done when:** tests with bots run full Grand Prix at 3, 6 and 10 players: driving, heat and stalls, jumps, lanes and bumps, craters, item boxes and all four items, Sky cows, the 15 s finish window, scoring, and a phone dropping mid-race.

```
Panic Buttons, new mode: Crater Crashers (racing). Read docs/HANDOFF.md, docs/BUILD-LOG.md and docs/SPEC-crater-crashers.md first. The box at the top of the spec wins over the text below it.
This session is Phase 1 only: the race on the server, plugged into the Panic Buttons engine, with bots, tests and a simulator. No screens yet, and not in the game list for everybody yet.
- Before you start, commit the spec, the art file and the handoff line on their own. Leave docs/PLAN-total-panic.md and assets/ alone.
- I played the driving mockup and like how it feels, so start from its numbers and rules: ~/apps/panic-buttons-dev/crater/page.html, between CORE-START and CORE-END, and sim.mjs next to it. Rewrite it properly for the server, don't paste it in.
- For the loop, the TV's own channel and a holding phone (player:still), follow server/modes/ufo-fly.js.
- Data files for the driving numbers, items and catch-up odds, and the 3 tracks (section 7), with the herd and the meteor shower.
- Race loop at about 20 updates a second: gas, a hot engine that's faster, stalls, jumps with the 0.6 s wait, 5 lanes that never fill up, bumps, craters, item boxes, Turbo, Space cow, Meteor (first place's own goes to second), Bubble, Sky cows, the 15 s finish window, help for whoever falls behind (easy to turn off), Grand Prix scoring, Total Panic and Team Panic.
- Gas counts as released after 0.5 s without a word from the phone. Somebody who drops out can rejoin in place.
- Each phone gets only its own heat and its own warning; the TV gets positions and events, never heat.
- Bots (section 10), and a simulator that reports finishing times, wins for brave, careful and timid drivers, jumping all the time, how often the leader at half wins, and how many are off the TV.
- Tests: a full Grand Prix at 3, 6 and 10 players, each item, a phone dropping and rejoining, a pause, and that heat never reaches the TV.
Run npm test, update the build log and the handoff, commit, and stop. Don't push, and don't start Phase 2.
```

### Phase 2: Phone and TV screens with sound
**Done when:** a full Grand Prix plays in browser tabs (one TV, 4+ phones) from the menu to the podium, smooth on the TV, with sounds.

```
Panic Buttons: Phase 2 of Crater Crashers. Read docs/HANDOFF.md, docs/BUILD-LOG.md (the Phase 1 entry) and docs/SPEC-crater-crashers.md (the box at the top, then sections 2, 8b, 9 and 10), and open docs/crater-crashers-art.html for the art.
This session is Phase 2 only: the screens and sounds.
- Add it to the game list (check the menu still fits). Lobby: each phone picks a buggy style.
- TV: the three tracks' scenery with parallax, lanes, the four buggy styles with alien drivers in player colors and every state, craters, boxes, cows, meteor rings, smoke and turbo flames, the pack camera with edge arrows, places bar, standings and podium. Smooth the server's positions.
- Phone: heat bar with words, look-ahead strip, big GAS (hold), JUMP, ITEM, LANE UP and LANE DOWN plus swipe, Sky cow lane picker after finishing.
- Sounds: engines, jump, crunch, moo, meteor whistle, stall sputter.
Play a full Grand Prix in tabs. Fix what you find, update the build log and the handoff, commit, and stop.
```

### Phase 3: Polish and a self-playtest
**Done when:** three full Grand Prix in tabs (3, 6 and 10 players) with no errors, it feels smooth over home wifi on real phones, and the build log has a short game night checklist.

```
Panic Buttons: Phase 3 of Crater Crashers. Read docs/HANDOFF.md and docs/BUILD-LOG.md first.
This session is polish only, no new features:
- Play with 3, 6 and 10 players. Tune heat, speeds, track lengths and catch-up odds so races are close, stalls hurt but are rare for careful drivers, and a track takes about 60 s.
- Check the TV camera with a big spread between first and last, and readability across a room. Check gas safety when a phone locks.
- Make sure every mode still starts from the menu and all tests pass.
Update the build log with a "ready for game night" checklist and the handoff, commit, and stop.
```

### Phase 4: Hosts
**Done when:** race commentators call a full Grand Prix on the TV with captions, and the owner has picked the lines and voices.

```
Panic Buttons: Phase 4 (last) of Crater Crashers. Read docs/HANDOFF.md, docs/BUILD-LOG.md and docs/GAME-HOSTS.md first.
This session is the hosts only: new characters as race commentators, old favorites as guests.
- Write the script and show it to the owner before recording anything. Then an audition page with a few voices.
- They may talk during the race, but short: a lead change, a meteor on first place, a stall near the flag. Never over a warning sound.
- Wire in what the owner keeps. Update the build log and the handoff, commit, and stop.
```

// Crater Crashers: the bots. They only do what a phone can do, and only go by what a person
// could see. All guesses.
import { LANES } from '../../client/src/crater/drive.js';
import { isCow, meteorFor, nextThing } from './crater-race.js';

// How hot they let it get, for the whole game.
export const NERVES = { careful: [45, 60], normal: [60, 78], bold: [78, 93] };
const COOLER = 18; // back on the gas this much below that
const MISS = [0.06, 0.18]; // how often they don't see a crater
const SWERVE = { crater: 0.4, cow: 0.6 }; // around it instead of over it
const DODGE = 0.8; // a meteor
const SEES = 1_100;
const JUMPS = 380; // this long before it
const WAIT = [500, 3_000]; // with an item
const SKY = [500, 6_000];

const between = (rng, [a, b]) => a + (b - a) * rng.next();
export function traitsOf(room, id) {
  return (room.gameData.bots[id] ??= (() => {
    const nerve = room.rng.pick(Object.keys(NERVES));
    return { nerve, limit: between(room.rng, NERVES[nerve]), miss: between(room.rng, MISS) };
  })());
}

export function botsDrive(room, race, minds) {
  for (const r of race.racers) {
    if (!room.botPlays(r.id)) continue;
    if (!minds.has(r.id)) minds.set(r.id, { thing: null, plan: null, meteor: null, dodges: false, useAt: null, skyAt: null });
    drive(room, race, r, minds.get(r.id));
  }
}
function drive(room, race, r, mind) {
  const { rng } = room;
  const act = (what, payload) => room.act(r.id, `player:${what}`, payload);
  if (r.time !== null) {
    mind.skyAt ??= race.t + between(rng, SKY);
    if (!r.skyCow && race.t >= mind.skyAt) act('skyCow', { lane: rng.int(0, LANES - 1) });
    return;
  }
  const { limit, miss } = traitsOf(room, r.id);
  if (r.gas ? r.heat > limit : r.heat < limit - COOLER) act(r.gas ? 'letGo' : 'hold');
  else if (r.gas) act('still');

  const thing = nextThing(race, r);
  const away = thing ? ((thing.x - r.x) / Math.max(r.v, 60)) * 1000 : Infinity;
  if (away < SEES && mind.thing !== thing) {
    const swerve = SWERVE[isCow(thing) ? 'cow' : 'crater'];
    mind.thing = thing;
    mind.plan = rng.next() < miss ? 'miss' : rng.next() < swerve ? 'swerve' : 'jump';
    if (mind.plan === 'swerve') {
      const ways = [-1, 1].filter((by) => {
        const lane = r.lane + by;
        const next = lane >= 0 && lane < LANES && nextThing(race, r, lane);
        return next !== false && (!next || next.x > thing.x + 200);
      });
      if (ways.length) act('lane', { by: rng.pick(ways) });
      mind.plan = 'jump'; // if they're still in this lane by then
    }
  }
  if (away < JUMPS && mind.thing === thing && mind.plan === 'jump') act('jump');

  const meteor = meteorFor(race, r);
  if (meteor && mind.meteor !== meteor.n) Object.assign(mind, { meteor: meteor.n, dodges: rng.next() < DODGE });
  if (meteor && mind.dodges && meteor.left < 450) act('jump');

  if (!r.item) { mind.useAt = null; return; }
  mind.useAt ??= race.t + between(rng, WAIT);
  if (race.t < mind.useAt) return;
  if (r.item === 'meteor' && room.teamOf(r.id) !== null) { // not on their own team
    const first = race.racers.filter((q) => q !== r && q.time === null).sort((a, b) => b.x - a.x)[0];
    if (first && room.teamOf(first.id) === room.teamOf(r.id)) return;
  }
  act('use');
}

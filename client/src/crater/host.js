// Moon Sports 9, "The Nueve", covers Crater Crashers: Polly Clause, Commander Parker and
// Udo from the farm. This decides what a moment is worth: no DOM, no sound, and the names
// are the ones in scripts/dj_script.json.
//
// During a race they say very little, and never over a warning: a meteor on its way, the
// herd, the shower or the last seconds. After a track they talk about what everybody saw.
import { ITEMS } from './items.js';

// ---------- during a race ----------
export const CALL = {
  start: 4_000, // of racing, before anybody says a word
  gap: 8_000, // quiet after a line
  most: 5, // a track
  after: 450, // after a crash: that has a sound of its own
  held: 4_000, // whoever was in front for this long was really in front
  pile: 900, // three crashes within this are one big one
  nearFlag: 2_600, // a stall here hurts
  flag: 1_400, // the flag is on the screen
  herd: 1_800, // after the first cow is on the road
  shower: 2_600, // without a ring, and it's over
  home: 6_000, // after the first one is home. Then the last seconds are ticking
};
// How often it's worth a line. The rest: every time there's room for one.
const CHANCE = { crater: 0.5, bump: 0.35, stall: 0.7, cow: 0.7, leader: 0.6, saved: 0.6, flag: 0.6, 'shower-over': 0.7 };

// Watches one track. push() gives what to do now: { say, delay }, { hush: true } or null.
// said(ms): that line is on, and takes this long. facts(): what happened, for afterwards.
export function watchRace({ track, rnd = Math.random, once = [] }) {
  let live = null;
  let first = null; // { id, at }
  let quiet = 0; // no word before this
  let calls = 0;
  let herd = null; // when they're really crossing
  let ring = null; // when the last ring of the shower was seen
  let homeAt = null;
  let flagSeen = false;
  let back = null; // who was last halfway
  let whole = false; // seen from the start
  const crashes = [];
  const done = new Set(once);
  const f = { stalls: 0, cows: 0, sky: false, lost: [] };
  const xOf = (id) => live?.b.find((b) => b[0] === id)?.[1] ?? 0;

  const worth = (moment, now, delay = 0) => {
    if (!live || live.t < CALL.start || now < quiet || calls >= CALL.most || done.has(moment)) return null;
    if (live.m.length || ring !== null || (homeAt !== null && now > homeAt + CALL.home)) return null;
    return rnd() < (CHANCE[moment] ?? 1) ? { say: moment, delay } : null;
  };
  const hush = (now, ms) => { quiet = Math.max(quiet, now + ms); return { hush: true }; };

  function onLive(now, next) {
    if (!live) whole = next.t < 500;
    live = next;
    const [lead] = next.b.filter((b) => b[4] !== 'done');
    if (next.m.some((m) => m[4] === null)) ring = now;
    else if (ring !== null && now > ring + CALL.shower) { ring = null; return worth('shower-over', now); }
    if (herd !== null && now > herd) { herd = null; return worth('herd', now); }
    if (!lead) return null;
    if (back === null && lead[1] > track.length / 2) back = next.b.at(-1)[0];
    const old = first;
    if (lead[0] !== old?.id) first = { id: lead[0], at: now };
    if (homeAt !== null) return null;
    if (!flagSeen && lead[1] > track.length - CALL.flag) { flagSeen = true; return worth('flag', now); }
    return old && first !== old && now - old.at > CALL.held ? worth('leader', now) : null;
  }
  const ON = {
    meteor: (e, now) => hush(now, ITEMS.meteor.warn + 300),
    herd: (e, now) => { herd = now + e.in + CALL.herd; return hush(now, e.in + 500); },
    shower: (e, now) => { ring = now; return hush(now, 1_000); },
    finish: (e, now) => { homeAt ??= now; return null; },
    pop: (e, now) => { if (e.why === 'cow') f.cows += 1; return worth('saved', now, CALL.after); },
    bump: (e, now) => worth('bump', now, CALL.after),
    stall: ({ id }, now) => {
      f.stalls += 1;
      const close = xOf(id) > track.length - CALL.nearFlag;
      if (close && live?.b[0][0] === id) f.lost.push(id);
      return worth(close ? 'stall-flag' : 'stall', now, CALL.after);
    },
    spin: ({ id, why, sky }, now) => {
      if (why === 'cow') f.cows += 1;
      if (sky) f.sky = true;
      const leads = live?.b[0][0] === id;
      if (leads && xOf(id) > track.length - CALL.nearFlag) f.lost.push(id);
      crashes.push(now);
      if (crashes.filter((t) => now - t <= CALL.pile).length === 3) return worth('pile-up', now, CALL.after);
      if (why === 'meteor') return leads ? worth('meteor', now, CALL.after) : null;
      return worth(sky ? 'sky-cow' : why, now, CALL.after);
    },
  };
  return {
    push: (kind, e, now) => (kind === 'live' ? onLive(now, e) : ON[e.what]?.(e, now) ?? null),
    said(moment, now, ms) { done.add(moment); calls += 1; quiet = Math.max(quiet, now + ms + CALL.gap); },
    facts: () => ({ ...f, back, whole }),
  };
}

// ---------- the stories ----------
// Somebody drops in or a story goes on, once a game and in this order: some lines only make
// sense after another one. It goes on with the next game, and on another evening.
export const STEPS = [['commander', 0], ['miles', 0], ['gerald', 0], ['commander', 1], ['sunny', 0], ['miles', 1], ['gerald', 1], ['commander', 2], ['sunny', 1], ['gerald', 2], ['miles', 2]];
// What the TV remembers. houston: the Commander's story has been told, so the ending may come.
export const storyOf = (was) => ({ step: 0, houston: false, ...was });
export const isStep = ({ moment }) => STEPS.some(([m]) => m === moment);
export function afterLine(story, line) {
  if (line.moment === 'houston') return { ...story, houston: false };
  if (!isStep(line)) return story;
  return { step: (story.step + 1) % STEPS.length, houston: story.houston || (line.moment === 'commander' && line.only === 2) };
}

// ---------- after a track ----------
const PHOTO = 300; // ms between the first two
const alone = (results) => { const ids = (results ?? []).filter((r) => r.place === 1).map((r) => r.id); return ids.length === 1 ? ids[0] : null; };
// Everything that's true about it. facts: from watchRace.
export function whatHappened({ results, races, track, round, tracks }, facts) {
  if (!results.some((r) => r.time !== null)) return []; // the host ended it
  const winner = alone(results);
  const [a, b] = results;
  const before = races[round - 2];
  return [
    [a && b && a.time !== null && b.time !== null && b.time - a.time < PHOTO, 'photo'],
    [winner && facts?.lost.some((id) => id !== winner), 'lost-it'],
    [winner && results.length > 3 && facts?.whole && facts.back === winner, 'from-the-back'],
    [winner && before && round < tracks && alone(before) === winner, 'same-winner'], // the last time it would give the podium away
    [results.filter((r) => r.time === null).length === 1, 'not-home'],
    [facts?.sky, 'cow-on-a-friend'],
    [track === 'cows' && facts?.whole && !facts.cows, 'no-cows'],
    [facts?.whole && !facts.stalls, 'no-stalls'],
    [facts && facts.stalls >= Math.max(4, results.length), 'many-stalls'],
  ].filter(([is]) => is).map(([, moment]) => moment);
}
// { moment, only }, or null for a quiet one. game: { said, step }, what there has been in
// this game. No story after the last track: the winner is next.
export function resultsMoment(st, game, story, rnd = Math.random) {
  if (!st.results?.length) return null;
  const last = st.round >= st.tracks;
  if (!last && !game.step && (st.round === st.tracks - 1 || rnd() < 0.4)) {
    const [moment, only] = STEPS[story.step % STEPS.length];
    return { moment, only };
  }
  const now = whatHappened(st, game.facts).filter((m) => !game.said.includes(m));
  if (now.length && rnd() < 0.75) return { moment: now[Math.floor(rnd() * now.length)] };
  if (!last && game.said.length && rnd() < 0.15) return null;
  const about = last ? 'after-last' : `after-${st.track}`;
  const any = rnd() < 0.45 && !game.said.includes('after-any');
  return { moment: any ? 'after-any' : about };
}

// ---------- over the podium ----------
const ABOUT = { stalls: [0, 4], cows: [1, 3], landed: [2, 3], streak: [3, 8] }; // which line, and from how many
export function endMoment({ end, races, tracks }, story, rnd = Math.random) {
  if (!end?.winners.length || !races.length) return null;
  if (story.houston && rnd() < 0.6) return { moment: 'houston' };
  if (end.winners.length > 1) return { moment: 'podium-tie' };
  const [id] = end.winners;
  const won = races.filter((r) => r.some((q) => q.id === id && q.place === 1)).length;
  if (won === tracks) return { moment: 'podium-all' };
  if (!won && races.length === tracks) return { moment: 'podium-none' };
  // "One of you": only if nobody else did as much.
  const about = end.awards.filter((a) => a.ids.length === 1 && a.n >= ABOUT[a.award][1]).map((a) => ABOUT[a.award][0]);
  return about.length && rnd() < 0.6 ? { moment: 'about', only: about } : { moment: 'podium' };
}

// Space Customs. Everybody smuggles crates past an inspector, and everybody is the
// inspector once (twice with 3 players). See docs/SPEC-space-customs.md, the box at the top wins. Items
// and coins are in client/src/customs/items.js.
//
// A round is DEAL (who's the inspector, five cards each), PACK, BELT and REVEAL.
// The belt is one crate after another: rd.line is what's coming, rd.gate is in the
// scan zone, rd.past is over. The phase timer always runs to the next thing on the
// belt, and a search holds it (rd.left is what was left of that crate's turn).
//
// Secrets: what's in a crate, until it's open. Only seeCrate and ownCrate send
// crates out, and only the first goes to everybody. Coins count too: a crate that
// rolls through is paid in the REVEAL, or the score would say what was in it. An
// X-ray and the tips are for the inspectors, and nobody learns who sent a tip.
import { INTRO } from '../engine/host.js';
import { WIFI } from '../engine/quick-tap.js';
import { COINS, ITEMS, VARIES, WEIGHTS, classOf, itemOf } from '../../client/src/customs/items.js';

export const MS = {
  deal: 5_000,
  pack: 30_000,
  lead: 2_000, // the belt starts, the gate is still empty
  crate: 5_000, // a new crate every
  gap: 500, // of which the scan zone is empty at the end; more than WIFI, so a late tap still finds its crate
  sweat: 1_000, // SEARCH is tapped, the crate is still shut
  search: 3_000, // how long the belt stops, sweating included
  reveal: 3_000,
  line: 1_200, // more for every smuggler in the reveal
  awayClaim: 1_200, // somebody's phone is gone: a claim is made for them
};
export const HAND = 5;
// One inspector for every three players, all at the same gate: 1, 2 from 6, 3 from 9.
export const PER_INSPECTOR = 3;
export const inspectorsFor = (n) => Math.max(1, Math.floor(n / PER_INSPECTOR));
// Crates per smuggler. Somebody who inspects alone in a big group (7 players, the last
// round) gets a short round, or they'd earn far more than those who had to share.
export const cratesFor = (n, inspectors = inspectorsFor(n)) => {
  if (inspectors === 1 && inspectorsFor(n) > 1) return 1;
  return [7, 8, 10].includes(n) ? 2 : 3;
};
// This few players: everybody inspects twice, or it's over in 3.5 minutes.
export const TWICE_UPTO = 3;
export const searchesFor = (crates) => Math.ceil(crates / 3);
const WIGGLES = 1 / 5;
const COMING = 3; // crates on the belt that everybody can see coming, with their weight
const NOBODY = 2; // crates roll past an empty gate before the rest goes through at once
const COMES_BACK = 30_000; // away for longer than this, their turn as the inspector is not waited for

const SILENT = { silent: true };
const err = (message) => ({ error: { code: 'CUSTOMS', message } });
const ignore = () => SILENT; // taps that cross a phase change are normal
const TAPS = ['player:pack', 'player:seal', 'player:claim', 'player:search', 'player:wave', 'player:xray', 'player:tip'];
const actions = (own = {}) => ({ ...Object.fromEntries(TAPS.map((t) => [t, ignore])), ...own });

const nameOf = (room, id) => room.players.get(id)?.name ?? id;
const isHere = (room, id) => !!room.players.get(id)?.connected;
const statsOf = (g, id) => (g.stats[id] ??= { smuggled: 0, busted: 0, searches: 0, wasted: 0, fines: 0, lies: 0 });
function pay(room, id, n) {
  const p = room.players.get(id);
  if (p) p.score = Math.max(0, p.score + n);
}

// ---------- whose turn ----------
// Everybody who's here and new to the game. The first time that's all of them.
function letIn(room) {
  const g = room.gameData;
  const fresh = room.seats().filter((p) => p.connected && !g.joined.has(p.id));
  for (const p of fresh) {
    p.pending = false;
    p.score = COINS.start;
    g.joined.add(p.id);
  }
  const ids = room.rng.shuffle(fresh.map((p) => p.id));
  // Twice in the same order, so nobody has two turns in a row. Whoever joins later gets one.
  const twice = !room.round && ids.length <= TWICE_UPTO;
  g.todo.push(...ids, ...(twice ? ids : []));
}
// Who can still have their turn: whoever is here, or was a moment ago.
const upNext = (room) => room.gameData.todo.filter((id) => {
  const p = room.players.get(id);
  return p.connected || Date.now() - p.goneAt < COMES_BACK;
});
const perGate = (room) => inspectorsFor(room.activePlayers().filter((p) => p.connected).length);
function pickInspectors(room) {
  const all = upNext(room);
  const here = all.filter((id) => isHere(room, id));
  const list = [...new Set(here.length ? here : all)];
  // 10 players: 3, 3, 2 and 2, or the last one would be alone.
  const most = perGate(room);
  const want = most > 2 && list.length === most + 1 ? most - 1 : most;
  const picked = list.splice(0, 1);
  // From different teams where possible, or they'd wave their own team through together.
  const teams = new Set([room.teamOf(picked[0])]);
  while (list.length && picked.length < want) {
    const i = Math.max(0, list.findIndex((id) => !teams.has(room.teamOf(id))));
    const [id] = list.splice(i, 1);
    teams.add(room.teamOf(id));
    picked.push(id);
  }
  return picked;
}
function nextTurn(room) {
  const g = room.gameData;
  const fresh = room.seats().some((p) => p.connected && !g.joined.has(p.id));
  return room.activePlayers().length > 1 && (fresh || upNext(room).length) ? 'DEAL' : 'GAME_END';
}

// ---------- cards and crates ----------
// Every hand has at least one contraband and two legal items.
function dealTo(room, ids) {
  const rd = room.roundData;
  const take = (ok) => rd.deck.splice(rd.deck.findIndex((id) => ok(itemOf(id))), 1)[0];
  const hands = ids.map((id) => [id, [take((i) => !i.legal), take((i) => i.legal), take((i) => i.legal)]]);
  for (const [id, cards] of hands) {
    while (cards.length < HAND) cards.push(take(() => true));
    rd.hands.set(id, { cards: room.rng.shuffle(cards), picks: [], sealed: false });
  }
}
// Whoever is here now smuggles. A phone that's away sits this round out.
function dealIn(room) {
  const rd = room.roundData;
  dealTo(room, room.activePlayers().filter((p) => p.connected && !rd.inspectors.includes(p.id) && !rd.hands.has(p.id)).map((p) => p.id));
}
const smugglers = (rd) => [...rd.hands.keys()];

const goodPicks = (rd, hand, cards) => Array.isArray(cards) && cards.length <= rd.each
  && new Set(cards).size === cards.length && cards.every((i) => Number.isInteger(i) && i >= 0 && i < hand.cards.length);
// Places in the hand. Sent with every change, so running out of time keeps them.
function pack(room, id, { cards }) {
  const rd = room.roundData;
  const hand = rd.hands.get(id);
  if (room.timer.paused || !hand || hand.sealed || !goodPicks(rd, hand, cards)) return SILENT;
  hand.picks = [...cards];
  return SILENT;
}
function seal(room, id, { cards }) {
  const rd = room.roundData;
  const hand = rd.hands.get(id);
  if (room.timer.paused || !hand || hand.sealed) return SILENT;
  const picks = cards ?? hand.picks;
  if (!goodPicks(rd, hand, picks) || picks.length !== rd.each) return err(`Pack ${rd.each} crates first.`);
  Object.assign(hand, { picks: [...picks], sealed: true });
  return allSealed(room) ? { to: 'BELT' } : {};
}
function allSealed(room) {
  const { hands } = room.roundData;
  const waiting = [...hands].filter(([id]) => isHere(room, id));
  return waiting.length ? waiting.every(([, h]) => h.sealed) : !hands.size;
}

function loadBelt(room) {
  const rd = room.roundData;
  const { rng } = room;
  const crates = [];
  for (const [owner, hand] of rd.hands) {
    const rest = rng.shuffle(hand.cards.map((_, i) => i).filter((i) => !hand.picks.includes(i)));
    hand.picks = [...hand.picks, ...rest].slice(0, rd.each);
    hand.sealed = true;
    for (const i of hand.picks) crates.push({ owner, item: hand.cards[i] });
  }
  // Numbered in the order of the belt, so a number says nothing.
  rd.line = rng.shuffle(crates).map((c, n) => ({
    ...c, n: n + 1,
    kg: Math.round(WEIGHTS[itemOf(c.item).weight] * (1 + VARIES * (2 * rng.next() - 1))),
    wiggle: rng.next() < WIGGLES ? rng.int(300, 3_000) : null, // ms into its turn
    at: null, until: null, claim: null, waved: [], xrayed: false,
    search: null, // { by, at, opens }
    fate: null, // passed, caught or wasted
    open: false,
  }));
  rd.searches = searchesFor(crates.length);
}

// ---------- the belt ----------
const somebodyThere = (room) => room.roundData.inspectors.some((id) => isHere(room, id));

function roll(room) {
  const rd = room.roundData;
  if (rd.gate) rd.past.push(settle(rd.gate));
  rd.gate = null;
  rd.missed = somebodyThere(room) ? 0 : rd.missed + 1;
  if (!rd.line.length || !rd.inspectors.length || rd.missed > NOBODY) return waveTheRest(room);
  const crate = rd.line.shift();
  const ms = room.scaleMs(MS.crate);
  rd.gate = crate;
  crate.at = Date.now();
  crate.until = crate.at + ms - MS.gap;
  room.startTimer(ms, { raw: true });
  claimIfAway(room);
  botsAtTheGate(room);
  return {};
}
// Not searched: it's through. What was in it comes out in the reveal.
const settle = (crate) => { crate.fate ??= 'passed'; return crate; };
function waveTheRest(room) {
  const rd = room.roundData;
  if (rd.gate?.search && !rd.gate.open) openCrate(room);
  for (const c of [...(rd.gate ? [rd.gate] : []), ...rd.line]) rd.past.push(settle(c));
  rd.gate = null;
  rd.line = [];
  return { to: 'REVEAL' };
}

// Is this tap about the crate in the scan zone, and in time? The phone hides its
// buttons at `until`. A tap that comes a bit later was made before that.
function atGate(room, n) {
  const { gate, left } = room.roundData;
  return !room.timer.paused && gate && gate.n === n && left === null && Date.now() <= gate.until + WIFI ? gate : null;
}
function claim(room, id, { n, item }) {
  const crate = atGate(room, n);
  if (!crate || crate.owner !== id || crate.claim || !itemOf(item)) return SILENT;
  crate.claim = item;
  return {};
}
function claimIfAway(room) {
  const crate = room.roundData.gate;
  if (!crate || crate.claim || crate.search || isHere(room, crate.owner)) return;
  room.after(MS.awayClaim, () => {
    if (isHere(room, crate.owner) || !atGate(room, crate.n) || crate.claim) return;
    crate.claim = room.rng.pick(ITEMS).id;
    room.broadcast();
  });
}
const inspects = (room, id, n) => (room.roundData.inspectors.includes(id) ? atGate(room, n) : null);

function search(room, id, { n }) {
  const rd = room.roundData;
  const crate = inspects(room, id, n);
  if (!crate || rd.searches < 1 || crate.waved.includes(id)) return SILENT;
  const now = Date.now();
  rd.searches -= 1;
  crate.search = { by: id, at: now, opens: now + MS.sweat };
  rd.left = Math.max(0, room.timer.endsAt - now);
  room.clearEvents();
  room.startTimer(MS.search, { raw: true });
  openLater(room);
  return {};
}
function openLater(room) {
  const { gate } = room.roundData;
  room.after(gate.search.opens - Date.now(), () => { if (room.roundData.gate === gate && gate.search) { openCrate(room); room.broadcast(); } });
}
function openCrate(room) {
  const { gate } = room.roundData;
  const g = room.gameData;
  const item = itemOf(gate.item);
  const { by } = gate.search;
  const theirs = statsOf(g, by);
  gate.open = true;
  theirs.searches += 1;
  if (item.legal) { // the station pays whatever the inspector can't
    gate.fate = 'wasted';
    theirs.wasted += 1;
    move(room, by, -COINS.wasted);
    move(room, gate.owner, COINS.wasted + item.coins);
  } else {
    gate.fate = 'caught';
    theirs.fines += item.coins;
    statsOf(g, gate.owner).busted += 1;
    g.jail.push({ item: item.id, owner: gate.owner, by });
    move(room, by, item.coins);
    move(room, gate.owner, -COINS.fine(item));
  }
}
// Coins for something that happened this round, also for the reveal.
function move(room, id, n) {
  const { coins } = room.roundData;
  const before = room.players.get(id)?.score ?? 0;
  pay(room, id, n);
  coins[id] = (coins[id] ?? 0) + (room.players.get(id)?.score ?? 0) - before;
}

// Final for this inspector. The crate rolls on at its own speed: the other one may
// still want it.
function wave(room, id, { n }) {
  const crate = inspects(room, id, n);
  if (!crate || crate.waved.includes(id)) return SILENT;
  crate.waved.push(id);
  return {};
}
function xray(room, id, { n }) {
  const rd = room.roundData;
  const crate = inspects(room, id, n);
  if (!crate || rd.xray) return SILENT;
  rd.xray = { n, shape: itemOf(crate.item).shape };
  crate.xrayed = true;
  return {};
}
// About the next crate of theirs that isn't at the gate yet.
function tip(room, id, { to }) {
  const rd = room.roundData;
  const g = room.gameData;
  if (room.timer.paused || !rd.hands.has(id) || g.tipped.has(id) || to === id || !rd.hands.has(to)) return SILENT;
  const crate = rd.line.find((c) => c.owner === to);
  if (!crate) return err(`${nameOf(room, to)} has no more crates.`); // not used up
  g.tipped.add(id);
  rd.tips.push({ n: crate.n, to });
  return {};
}

// ---------- the end of a round ----------
function reveal(room) {
  const rd = room.roundData;
  const g = room.gameData;
  payThrough(room);
  g.played += 1;
  for (const c of rd.past) c.open = true;
  rd.lines = smugglers(rd).map((id) => ({
    id, coins: rd.coins[id] ?? 0,
    crates: rd.past.filter((c) => c.owner === id).map(({ n, item, claim: said, fate }) => ({ n, item, claim: said, fate })),
  }));
  logRound(room);
}
// Whatever rolled through and isn't paid yet.
function payThrough(room) {
  for (const c of room.roundData?.past ?? []) {
    if (c.fate !== 'passed' || c.open) continue;
    const item = itemOf(c.item);
    const s = statsOf(room.gameData, c.owner);
    move(room, c.owner, item.coins);
    if (!item.legal) s.smuggled += 1;
    if (c.claim && c.claim !== c.item) s.lies += 1;
    c.open = true;
  }
}
function logRound(room) {
  const rd = room.roundData;
  const count = (ok) => rd.past.filter(ok).length;
  const inside = (n) => rd.past.find((c) => c.n === n);
  const xrayed = rd.xray && inside(rd.xray.n);
  const parts = [
    `inspector ${rd.inspectors.map((id) => nameOf(room, id)).join(' + ') || 'gone'}`,
    `${rd.past.length} crates, ${count((c) => !itemOf(c.item).legal)} contraband`,
    `claims ${count((c) => c.claim === c.item)} true, ${count((c) => c.claim && c.claim !== c.item)} false, ${count((c) => !c.claim)} none`,
    `searches ${count((c) => c.fate === 'caught')} right, ${count((c) => c.fate === 'wasted')} wrong, ${rd.searches} left`,
    xrayed ? `x-ray ${rd.xray.shape} on ${xrayed.item} (${xrayed.fate})` : 'no x-ray',
    ...rd.tips.filter((t) => inside(t.n)).map((t) => `tip on ${nameOf(room, t.to)} ${itemOf(inside(t.n).item).legal ? 'false' : 'true'}`),
    `coins ${Object.entries(rd.coins).map(([id, n]) => `${nameOf(room, id)} ${n < 0 ? n : `+${n}`}`).join(', ')}`,
  ];
  console.log(`⏱ Space Customs ${room.roomCode} round ${room.round}: ${parts.join('; ')}`);
}
// Best first, people with the same coins together.
function byCoins(room) {
  const all = room.activePlayers();
  return [...new Set(all.map((p) => p.score))].sort((a, b) => b - a).map((n) => all.filter((p) => p.score === n).map((p) => p.id));
}
const AWARDS = { smuggler: 'smuggled', inspector: 'fines', wasted: 'wasted', liar: 'lies' };
function awardsOf(g) {
  return Object.entries(AWARDS).flatMap(([award, key]) => {
    const n = Math.max(0, ...Object.values(g.stats).map((s) => s[key]));
    return n ? [{ award, n, ids: Object.keys(g.stats).filter((id) => g.stats[id][key] === n) }] : [];
  });
}

// ---------- bots ----------
// They only go by what a person in their place could see.
const RISKS = ['careful', 'normal', 'bold'];
const between = (room, a, b) => a + (b - a) * room.rng.next();
const traitsOf = (room, id) => (room.gameData.bots[id] ??= {
  risk: room.rng.pick(RISKS),
  eager: between(room, -0.08, 0.08), // to search; null never does
  packs: [4_000, 12_000],
});
export function botPacks(hand, each, risk) {
  const best = hand.map((id, i) => ({ i, ...itemOf(id) })).sort((a, b) => b.coins - a.coins);
  const bad = best.filter((c) => !c.legal);
  const legal = best.filter((c) => c.legal);
  const want = Math.max(each - legal.length, Math.min(bad.length, { careful: 0, normal: 1, bold: each }[risk]));
  return [...bad.slice(0, want), ...legal].slice(0, each).map((c) => c.i);
}
// The truth about half the time. A lie fits the weight that's on the TV.
function botClaims(room, crate) {
  const item = itemOf(crate.item);
  if (room.rng.next() < (item.legal ? 0.7 : 0.2)) return item.id;
  const fits = ITEMS.filter((i) => i.weight === item.weight && i.id !== item.id && (item.legal || i.legal));
  return room.rng.pick(fits).id;
}
// How likely it's contraband, from the deck, the weight and maybe the shape.
export function chanceOf(kg, shape = null) {
  const could = ITEMS.filter((i) => i.weight === classOf(kg) && (!shape || i.shape === shape));
  const count = (list) => list.reduce((sum, i) => sum + i.copies, 0);
  return count(could.filter((i) => !i.legal)) / count(could);
}
function botSearches(room, id, crate) {
  const rd = room.roundData;
  const { eager } = traitsOf(room, id);
  if (eager === null || rd.searches < 1) return false;
  let hunch = chanceOf(crate.kg, rd.xray?.n === crate.n ? rd.xray.shape : null) + eager + between(room, -0.2, 0.2);
  if (rd.tips.some((t) => t.n === crate.n)) hunch += 0.12;
  if (room.teamOf(id) !== null && room.teamOf(id) === room.teamOf(crate.owner)) hunch -= 0.4;
  // Searches left over at the end are worth nothing.
  const spare = rd.searches / (rd.line.length + 1);
  return hunch > 0.4 - 0.35 * (spare - 1 / 3);
}
function botsPack(room) {
  for (const id of smugglers(room.roundData)) {
    if (!room.botPlays(id)) continue;
    const { risk, packs } = traitsOf(room, id);
    room.after(room.scaleMs(between(room, ...packs)), () => {
      const { hands, each } = room.roundData;
      if (room.botPlays(id) && hands.has(id)) room.act(id, 'player:seal', { cards: botPacks(hands.get(id).cards, each, each === 1 && risk === 'normal' ? room.rng.pick(['careful', 'bold']) : risk) });
    });
  }
}
function botsAtTheGate(room) {
  const rd = room.roundData;
  const crate = rd.gate;
  if (!crate || crate.search) return;
  const zone = crate.until - crate.at;
  const later = (id, from, to, fn) => room.after(crate.at + zone * between(room, from, to) - Date.now(), () => { if (room.botPlays(id) && rd.gate === crate) fn(); });
  if (room.botPlays(crate.owner)) later(crate.owner, 0.15, 0.4, () => room.act(crate.owner, 'player:claim', { n: crate.n, item: botClaims(room, crate) }));
  for (const id of rd.inspectors) {
    if (!room.botPlays(id)) continue;
    if (classOf(crate.kg) === 'heavy' && traitsOf(room, id).eager !== null) later(id, 0.2, 0.4, () => room.act(id, 'player:xray', { n: crate.n }));
    later(id, 0.5, 0.9, () => room.act(id, botSearches(room, id, crate) ? 'player:search' : 'player:wave', { n: crate.n }));
  }
  const gossip = smugglers(rd).filter((id) => room.botPlays(id) && !room.gameData.tipped.has(id));
  if (!gossip.length || room.rng.next() > 0.06) return;
  const id = room.rng.pick(gossip);
  const about = [...new Set(rd.line.map((c) => c.owner))].filter((q) => q !== id);
  if (about.length) later(id, 0.2, 0.8, () => room.act(id, 'player:tip', { to: room.rng.pick(room.foes(id, about)) }));
}

// ---------- the mode ----------
// Everybody may see this. What's in it only once it's open.
function seeCrate({ n, owner, kg, wiggle, at, until, claim: said, waved, xrayed, search: s, fate, open, item }) {
  return { n, owner, kg, wiggle, at, until, claim: said, waved: [...waved], xrayed, search: s && { ...s }, fate, item: open ? item : null };
}
// Only for the owner. ahead: how many come first, 0 at the gate, null when it's over.
function ownCrate(rd, crate) {
  const i = rd.line.indexOf(crate);
  return { n: crate.n, item: crate.item, kg: crate.kg, claim: crate.claim, fate: crate.fate, ahead: i >= 0 ? i + 1 : rd.gate === crate ? 0 : null };
}

export const spaceCustomsMode = {
  id: 'space-customs',
  name: 'Space Customs',
  music: 'last-call', // Ruby's lounge: it's her smuggling ring
  minPlayers: 3,
  maxPlayers: 10,
  settings: [],

  newGame() {
    return {
      joined: new Set(), // dealt in at least once
      todo: [], // who still has to be the inspector, once for every turn
      again: false, // the inspector left before the belt started: same round, somebody else
      played: 0, // rounds
      tipped: new Set(),
      jail: [], // { item, owner, by }
      stats: {}, // see statsOf
      bots: {},
      winners: null,
    };
  },

  firstPhase: 'DEAL',
  hostWaits: ['INTRO', 'REVEAL'], // Beep and Dot get to finish. At the gate the players talk

  // For Total Panic. Null if it was over before one round was.
  places: (room) => (room.gameData.played ? byCoins(room) : null),

  onPlayerDisconnected(room, id) {
    if (room.timer.paused) return;
    if (room.phase === 'PACK' && allSealed(room)) room.setPhase('BELT');
    else if (room.phase === 'BELT' && room.roundData.gate?.owner === id) claimIfAway(room);
  },

  // Left for good: everything of theirs is gone, and an empty gate just waits for
  // the next crate. Phones that dropped keep theirs.
  onPlayerKicked(room, id) {
    const g = room.gameData;
    const rd = room.roundData;
    if (room.phase === 'INTRO') { // nobody dealt in yet
      if (room.activePlayers().length < 2) room.setPhase('GAME_END');
      return;
    }
    const others = (list) => list.filter((c) => c.owner !== id);
    g.todo = g.todo.filter((q) => q !== id);
    g.joined.delete(id);
    delete g.stats[id];
    g.jail = g.jail.filter((j) => j.owner !== id && j.by !== id);
    rd.inspectors = rd.inspectors.filter((q) => q !== id);
    rd.hands.delete(id);
    rd.line = others(rd.line);
    rd.past = others(rd.past);
    if (rd.gate?.owner === id) rd.gate = null;
    if (rd.gate?.search?.by === id && !rd.gate.open) Object.assign(rd.gate, { search: null, fate: 'passed' }); // never opened
    rd.tips = rd.tips.filter((t) => t.to !== id);
    if (rd.lines) rd.lines = rd.lines.filter((l) => l.id !== id);
    delete rd.coins[id];
    if (room.activePlayers().length < 2) { room.setPhase('GAME_END'); return; }
    if (room.timer.paused || !['DEAL', 'PACK'].includes(room.phase)) return;
    if (!rd.inspectors.length) room.setPhase(noInspector(room));
    else if (room.phase === 'PACK' && allSealed(room)) room.setPhase('BELT');
  },

  phases: {
    INTRO,

    DEAL: {
      onEnter(room) {
        const g = room.gameData;
        letIn(room);
        if (!g.again) room.round += 1;
        g.again = false;
        const inspectors = pickInspectors(room);
        for (const id of inspectors) g.todo.splice(g.todo.indexOf(id), 1); // one turn, they may have another
        room.roundData = {
          inspectors,
          each: 0, // crates per smuggler
          deck: room.rng.shuffle(ITEMS.flatMap((i) => Array(i.copies).fill(i.id))), // a full one every round
          hands: new Map(), // smuggler -> { cards, picks, sealed }
          line: [], gate: null, past: [],
          left: null, // the belt is stopped: ms this crate's turn goes on for afterwards
          missed: 0, // crates in a row with no inspector there
          searches: 0,
          xray: null, // { n, shape }
          tips: [], // { n, to }, never from whom
          coins: {}, // id -> won or lost this round
          lines: null, // the reveal
          revealAt: null, // when it began: it has no fixed length, a host may have more to say
          pausedAt: null,
        };
        dealIn(room);
        room.roundData.each = cratesFor(room.activePlayers().filter((p) => p.connected).length, inspectors.length);
        room.startTimer(MS.deal);
      },
      onTimeout(room) {
        const rd = room.roundData;
        if (!rd.inspectors.length) return { to: noInspector(room) }; // they left during a pause
        dealIn(room); // somebody may be back
        return { to: rd.hands.size ? 'PACK' : 'GAME_END' };
      },
      actions: actions(),
    },

    PACK: {
      onEnter(room) {
        room.startTimer(MS.pack);
        botsPack(room);
      },
      onTimeout: (room) => ({ to: room.roundData.inspectors.length ? 'BELT' : noInspector(room) }),
      onResume(room) {
        if (allSealed(room)) room.setPhase('BELT');
        else botsPack(room);
      },
      actions: actions({ 'player:pack': pack, 'player:seal': seal }),
    },

    BELT: {
      onEnter(room) {
        loadBelt(room);
        room.startTimer(MS.lead, { raw: true });
      },
      onTimeout(room) {
        const rd = room.roundData;
        // The host's Skip, not the timer: the rest goes through.
        if (room.timerHandle || room.timer.paused) return waveTheRest(room);
        if (rd.left === null) return roll(room);
        // The crate has been searched and the belt starts again.
        if (rd.gate?.search && !rd.gate.open) openCrate(room);
        if (rd.gate) rd.past.push(settle(rd.gate));
        rd.gate = null;
        room.startTimer(rd.left, { raw: true });
        rd.left = null;
        return {};
      },
      onPause(room) { room.roundData.pausedAt = Date.now(); },
      onResume(room) {
        const rd = room.roundData;
        const { gate } = rd;
        const ms = Date.now() - rd.pausedAt;
        rd.pausedAt = null;
        if (!gate) return;
        gate.at += ms;
        gate.until += ms;
        if (gate.search) {
          gate.search.at += ms;
          gate.search.opens += ms;
          if (!gate.open) openLater(room);
        } else {
          claimIfAway(room);
          botsAtTheGate(room);
        }
      },
      actions: actions({ 'player:claim': claim, 'player:search': search, 'player:wave': wave, 'player:xray': xray, 'player:tip': tip }),
    },

    REVEAL: {
      onEnter(room) {
        reveal(room);
        room.roundData.revealAt = Date.now();
        room.startTimer(MS.reveal + MS.line * room.roundData.lines.length);
      },
      onTimeout: (room) => ({ to: nextTurn(room) }),
      actions: actions(),
    },

    GAME_END: {
      onEnter(room) {
        const g = room.gameData;
        payThrough(room); // the host ended it halfway: what's through is through
        g.winners = g.played ? byCoins(room)[0] ?? [] : [];
        room.roundData = null;
      },
      actions: actions(),
    },
  },

  publicView(room) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = {
      rounds: null, inspectors: [], smugglers: [], sealed: [], each: 0, searches: 0, xrayUsed: false, tips: 0,
      gate: null, coming: [], toCome: 0, past: [], stopped: false, coins: {}, lines: null, revealAt: null, jail: g.jail ?? [], end: null,
    };
    if (room.phase === 'GAME_END') out.end = { winners: g.winners ?? [], order: g.played ? byCoins(room) : [], stats: g.stats, awards: awardsOf(g) };
    if (!rd) return out;
    return Object.assign(out, {
      rounds: room.round + Math.ceil(g.todo.length / perGate(room)),
      inspectors: rd.inspectors,
      smugglers: smugglers(rd),
      sealed: [...rd.hands].filter(([, h]) => h.sealed).map(([id]) => id),
      each: rd.each,
      searches: rd.searches, // left
      xrayUsed: !!rd.xray,
      tips: rd.tips.length, // "Someone tipped off the inspector"
      gate: rd.gate && seeCrate(rd.gate),
      coming: rd.line.slice(0, COMING).map(seeCrate),
      toCome: rd.line.length,
      past: rd.past.map(seeCrate),
      stopped: rd.left !== null, // the belt, for a search
      coins: rd.coins,
      lines: rd.lines,
      revealAt: rd.revealAt,
    });
  },

  privateView(room, id) {
    const g = room.gameData;
    const rd = room.roundData;
    const out = { role: null, hand: [], picks: [], sealed: false, crates: [], canTip: false, xray: null, tips: [] };
    if (!rd) return out;
    if (rd.inspectors.includes(id)) return { ...out, role: 'inspector', xray: rd.xray, tips: rd.tips };
    const hand = rd.hands.get(id);
    if (!hand) return out; // away at the deal, or new
    const crates = [...rd.past, ...(rd.gate ? [rd.gate] : []), ...rd.line].filter((c) => c.owner === id);
    return {
      ...out, role: 'smuggler',
      hand: ['DEAL', 'PACK'].includes(room.phase) ? hand.cards : [], picks: hand.picks, sealed: hand.sealed,
      crates: crates.map((c) => ownCrate(rd, c)),
      canTip: room.phase === 'BELT' && !g.tipped.has(id),
    };
  },
};

// The inspector left before the belt started. Somebody else, with new cards.
function noInspector(room) {
  const to = nextTurn(room);
  if (to === 'DEAL') room.gameData.again = true;
  return to;
}

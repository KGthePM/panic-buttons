// Lily at the door: what she says when, and how much she leaves to the DJs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NIGHT, canBeHeard, lookAround, newDoor, notice, said, whatNow } from '../client/src/tv/lobby-host.js';

const CLIPS = JSON.parse(readFileSync(new URL('../client/src/audio/host-clips.json', import.meta.url))).lobby;
const T0 = 1_800_000_000_000;
const room = (people = 0, over = {}) => ({
  roomCode: 'LILY', phase: 'PICK', hostId: 'p0', minPlayers: null, maxPlayers: 10, blocked: null, radio: { tune: 'last-call', djs: true },
  players: Array.from({ length: people }, (_, i) => ({ id: `p${i}`, connected: true, ready: false, bot: false })), ...over,
});
const bot = { id: 'b1', connected: true, ready: true, bot: true };

// A door with a clock: go(seconds) returns everything she said on the way.
function door({ longAt = 0, opened = false, first = room(), onAir = true, rnd = () => 0 } = {}) {
  const d = newDoor();
  let now = T0;
  const see = (st) => notice(d, lookAround(st, onAir), now, rnd);
  const go = (secs) => {
    const out = [];
    for (const end = now + secs * 1000; now < end; now += 500) {
      if (now < d.spokeAt) continue; // still talking
      const next = whatNow(d, now, { longAt, opened });
      if (!next) continue;
      assert.ok(CLIPS[next.moment], next.moment);
      const clips = CLIPS[next.moment].filter((c, i) => (!next.only || next.only.includes(i)) && canBeHeard(c, d.seen));
      said(d, next.moment, now, (clips[0]?.s ?? 0) * 1000);
      if (clips.length) out.push(next.moment);
    }
    return out;
  };
  see(first);
  return { d, see, go, next: (opts) => whatNow(d, now, { longAt, opened, ...opts }) };
}

test('the long welcome is once a night, and a refresh gets none', () => {
  assert.deepEqual(door().next(), { moment: 'open', only: [0] });
  assert.deepEqual(door({ longAt: T0 - NIGHT + 1000 }).next(), { moment: 'open', only: [1, 2] });
  assert.equal(door({ opened: true }).next(), null);
  assert.equal(door({ first: room(5) }).next(), null);
});

test('the first phone waits for the end of the welcome, then gets its line', () => {
  const lily = door();
  assert.deepEqual(lily.go(3), ['open']);
  lily.see(room(1));
  lily.see(room(2)); // the second one doesn't take the first one's line
  assert.deepEqual(lily.go(30), ['first-phone']);
});

test('ten people coming in get a few lines, not ten', () => {
  const lily = door({ opened: true });
  const out = [];
  for (let n = 1; n <= 10; n++) { lily.see(room(n)); out.push(...lily.go(6)); }
  assert.deepEqual([...out, ...lily.go(20)], ['first-phone', 'joining', 'full']);
});

test('old news is no news', () => {
  const lily = door({ opened: true, first: room(3) });
  lily.d.spokeAt = T0 + 20_000; // she, or a DJ, is still talking
  lily.see(room(4));
  assert.deepEqual(lily.go(50), []);
});

test('short of players: no "two of you" with a bot there, and nothing about too few with three', () => {
  const two = door({ opened: true, first: room(2) });
  assert.deepEqual(two.go(130), ['just-two', 'need-more']);
  assert.ok(!door({ opened: true, first: room(3) }).go(600).some((m) => ['just-two', 'need-more', 'bots'].includes(m)));
  const waits = (over) => door({ opened: true, first: room(1, { phase: 'LOBBY', minPlayers: 3, ...over }) }).go(600);
  assert.ok(waits().includes('bots'));
  assert.ok(!waits({ botsAllowed: false }).includes('bots'), 'no bots for a game that takes none');
});

test('the last button: only when one person keeps everybody waiting', () => {
  const lobby = (ready) => { const st = room(4, { phase: 'LOBBY', minPlayers: 3 }); st.players.forEach((p, i) => { p.ready = i < ready; }); return st; };
  const lily = door({ opened: true, first: lobby(2) });
  assert.deepEqual(lily.go(20), []);
  lily.see(lobby(3));
  assert.deepEqual(lily.go(5), []);
  assert.deepEqual(lily.go(5), ['last-button']);
  assert.deepEqual(lily.go(60), []);
});

test('the crown: a phone that blinks off for a moment has not left', () => {
  const gone = room(3); gone.players[0].connected = false;
  const lily = door({ opened: true, first: room(3) });
  lily.see(gone); assert.deepEqual(lily.go(4), []);
  lily.see(room(3)); assert.deepEqual(lily.go(10), []);
  lily.see(gone); assert.deepEqual(lily.go(12), ['crown-gone']);
});

test('back from a game: only from a finished one, and the visit starts over', () => {
  const lily = door({ opened: true, first: room(4) });
  lily.see(room(4, { phase: 'LIVE' }));
  assert.deepEqual(lily.go(300), []); // the game has its own hosts
  lily.see(room(4));
  assert.deepEqual(lily.go(10), []); // stopped halfway
  lily.see(room(4, { phase: 'GAME_END' }));
  lily.see(room(4, { phase: 'LOBBY' }));
  assert.deepEqual(lily.go(10), ['back']);
});

test('Total Panic is one visit: no "one more game?" between two of its games', () => {
  const lily = door({ opened: true, first: room(4) });
  const at = (phase, tour = {}) => lily.see(room(4, { phase, tour }));
  at('GAME_END'); at('STANDINGS'); at('LOBBY');
  assert.deepEqual(lily.go(10), []);
  at('GAME_END'); at('CHAMPION'); at('PICK', null);
  assert.deepEqual(lily.go(10), ['back']);
});

test('with the radio off nobody talks from inside it, and the feud needs Ruby\'s own station', () => {
  const off = door({ opened: true, first: room(2), onAir: false });
  const heard = off.go(900);
  assert.ok(!heard.includes('radio') && !heard.includes('feud'), heard.join());
  for (const c of CLIPS.feud) assert.equal(canBeHeard(c, { onAir: false }), false);
  assert.ok(!door({ opened: true, first: room(4, { radio: { tune: 'sunburn' } }) }).go(900).includes('feud'));
  assert.ok(door({ opened: true, first: room(4) }).go(900).includes('feud'));
});

test('a long wait belongs to the DJs: she has a few lines, then she is done', () => {
  for (const n of [1, 2, 4]) {
    const lily = door({ opened: true, first: room(n) });
    assert.ok(lily.go(600).length <= 5, `${n} people`);
    assert.deepEqual(lily.go(3600), []);
  }
});

test('a bot gets a word, the second one doesn\'t', () => {
  const lily = door({ opened: true, first: room(2) });
  const st = room(2); st.players.push(bot); lily.see(st);
  assert.deepEqual(lily.go(5), ['bot-added']);
  const more = room(2); more.players.push(bot, { ...bot, id: 'b2' }); lily.see(more);
  assert.deepEqual(lily.go(20), []);
});
